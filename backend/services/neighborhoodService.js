import mongoose from 'mongoose';
import { haversineDistanceKm } from '../utils/pgHelpers.js';

const OVERPASS_ENDPOINTS = [
  'https://lz4.overpass-api.de/api/interpreter',
  'https://overpass-api.de/api/interpreter',
];

const PHOTON_ENDPOINT = 'https://photon.komoot.io/api/';

export const NEIGHBORHOOD_CATEGORIES = [
  { key: 'bus_stops', label: 'Bus stops' },
  { key: 'metro_stations', label: 'Metro stations' },
  { key: 'hospitals', label: 'Hospitals' },
  { key: 'grocery_stores', label: 'Grocery stores' },
  { key: 'restaurants', label: 'Restaurants' },
  { key: 'colleges', label: 'Colleges' },
];

const PHOTON_CATEGORY_QUERIES = [
  { category: 'bus_stops', q: 'bus', tag: 'highway:bus_stop', delta: 0.022 },
  { category: 'metro_stations', q: 'metro', tag: 'railway:station', delta: 0.055 },
  { category: 'hospitals', q: 'hospital', tag: 'amenity:hospital', delta: 0.025 },
  { category: 'grocery_stores', q: 'mart', tag: 'shop:supermarket', delta: 0.025 },
  { category: 'restaurants', q: 'cafe', tag: 'amenity:restaurant', delta: 0.02 },
  { category: 'colleges', q: 'college', tag: 'amenity:college', delta: 0.03 },
];

const CACHE_TTL_MS = 12 * 60 * 60 * 1000;
const PARTIAL_CACHE_TTL_MS = 15 * 60 * 1000;
const insightsCache = new Map();
const inFlightLookups = new Map();

const neighborhoodCacheSchema = new mongoose.Schema(
  {
    gridKey: { type: String, required: true, unique: true, index: true },
    payload: { type: mongoose.Schema.Types.Mixed, required: true },
    storedAt: { type: Date, default: Date.now },
  },
  { versionKey: false }
);

const NeighborhoodCache =
  mongoose.models.NeighborhoodCache ||
  mongoose.model('NeighborhoodCache', neighborhoodCacheSchema);

export function createEmptyCategories() {
  return {
    bus_stops: [],
    metro_stations: [],
    hospitals: [],
    grocery_stores: [],
    restaurants: [],
    colleges: [],
  };
}

export function buildNeighborhoodOverpassQuery(lat, lng) {
  const originLat = Number(lat);
  const originLng = Number(lng);
  const dLat = 0.018;
  const dLng = 0.019;
  const bbox = [
    (originLat - dLat).toFixed(5),
    (originLng - dLng).toFixed(5),
    (originLat + dLat).toFixed(5),
    (originLng + dLng).toFixed(5),
  ].join(',');

  return `
[out:json][timeout:12][bbox:${bbox}];
(
  node["highway"="bus_stop"];
  node["amenity"="bus_station"];
  node["railway"="station"]["station"="subway"];
  way["railway"="station"]["station"="subway"];
  node["railway"="subway_entrance"];
  node["amenity"~"^(hospital|clinic)$"];
  way["amenity"="hospital"];
  node["shop"~"^(supermarket|convenience|grocery|greengrocer)$"];
  node["amenity"~"^(restaurant|cafe|fast_food)$"];
  node["amenity"~"^(college|university)$"];
  way["amenity"~"^(college|university)$"];
);
out center qt;
`.trim();
}

export function classifyOsmPoi(element) {
  const tags = element?.tags || {};
  const name = tags.name?.trim();
  const lat = element?.lat ?? element?.center?.lat;
  const lng = element?.lon ?? element?.center?.lon;

  if (!name || typeof lat !== 'number' || typeof lng !== 'number') {
    return null;
  }

  let category = null;
  if (tags.station === 'subway' || tags.railway === 'subway_entrance') {
    category = 'metro_stations';
  } else if (
    tags.highway === 'bus_stop' ||
    tags.amenity === 'bus_station' ||
    (tags.public_transport === 'platform' && tags.bus === 'yes')
  ) {
    category = 'bus_stops';
  } else if (tags.amenity === 'hospital' || tags.amenity === 'clinic') {
    category = 'hospitals';
  } else if (tags.amenity === 'college' || tags.amenity === 'university') {
    category = 'colleges';
  } else if (/^(supermarket|convenience|grocery|greengrocer)$/.test(tags.shop || '')) {
    category = 'grocery_stores';
  } else if (/^(restaurant|cafe|fast_food)$/.test(tags.amenity || '')) {
    category = 'restaurants';
  }

  if (!category) return null;

  const street = [tags['addr:street'], tags['addr:suburb'] || tags['addr:neighbourhood']]
    .map((part) => part?.trim())
    .filter(Boolean)
    .join(', ');

  return {
    id: `${element.type || 'node'}:${element.id}`,
    category,
    name,
    lat,
    lng,
    subType: tags.station || tags.amenity || tags.shop || tags.highway || '',
    address: tags['addr:full']?.trim() || street || '',
  };
}

export function mapPhotonFeatureToPoi(feature, category) {
  const coords = feature?.geometry?.coordinates;
  const props = feature?.properties || {};
  const name = props.name?.trim();

  if (!name || !Array.isArray(coords) || coords.length < 2) {
    return null;
  }

  const [lng, lat] = coords;
  if (typeof lat !== 'number' || typeof lng !== 'number') {
    return null;
  }

  const address = [props.street, props.district || props.suburb, props.city]
    .map((part) => part?.trim())
    .filter(Boolean)
    .join(', ');

  return {
    id: `${props.osm_type || 'N'}:${props.osm_id || name}:${category}`,
    category,
    name,
    lat,
    lng,
    subType: props.osm_value || '',
    address,
  };
}

export function summarizeNeighborhoodElements(
  pois = [],
  originLat,
  originLng,
  limitPerCategory = 5
) {
  const buckets = {
    bus_stops: new Map(),
    metro_stations: new Map(),
    hospitals: new Map(),
    grocery_stores: new Map(),
    restaurants: new Map(),
    colleges: new Map(),
  };

  for (const item of pois) {
    const poi = item?.category ? item : classifyOsmPoi(item);
    if (!poi || !(poi.category in buckets)) continue;

    const rawKm = haversineDistanceKm(originLat, originLng, poi.lat, poi.lng);
    const distanceMeters = Math.round(rawKm * 1000);
    const distanceKm = Math.round(rawKm * 100) / 100;

    const dedupeKey = poi.name.toLowerCase().replace(/\s+/g, ' ');
    const existing = buckets[poi.category].get(dedupeKey);
    if (!existing || distanceMeters < existing.distanceMeters) {
      buckets[poi.category].set(dedupeKey, {
        ...poi,
        distanceKm,
        distanceMeters,
      });
    }
  }

  const categories = createEmptyCategories();
  let totalCount = 0;

  for (const { key } of NEIGHBORHOOD_CATEGORIES) {
    const sorted = Array.from(buckets[key].values())
      .sort((a, b) => a.distanceMeters - b.distanceMeters)
      .slice(0, limitPerCategory);
    categories[key] = sorted;
    totalCount += sorted.length;
  }

  return {
    categories,
    totalCount,
    fetchedAt: new Date().toISOString(),
    source: 'OpenStreetMap (Overpass & Photon)',
    license: 'ODbL-1.0',
  };
}

async function queryOverpass(query) {
  const startedAt = Date.now();
  let lastError = null;

  for (let i = 0; i < OVERPASS_ENDPOINTS.length; i += 1) {
    if (i > 0 && Date.now() - startedAt > 4000) break;

    const endpoint = OVERPASS_ENDPOINTS[i];
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 9000);
    try {
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8',
          'User-Agent': 'StayoraBengaluruApp/1.0',
        },
        body: new URLSearchParams({ data: query }).toString(),
        signal: controller.signal,
      });
      if (!response.ok) {
        throw new Error(`Overpass returned HTTP ${response.status}`);
      }
      const data = await response.json();
      if (!Array.isArray(data?.elements)) {
        throw new Error(data?.remark || 'Overpass response missing elements array.');
      }
      return data.elements;
    } catch (err) {
      lastError = err;
    } finally {
      clearTimeout(timer);
    }
  }

  throw lastError || new Error('Overpass unavailable');
}

async function queryPhotonCategory(lat, lng, spec) {
  const originLat = Number(lat);
  const originLng = Number(lng);
  const bbox = [
    (originLng - spec.delta).toFixed(4),
    (originLat - spec.delta).toFixed(4),
    (originLng + spec.delta).toFixed(4),
    (originLat + spec.delta).toFixed(4),
  ].join(',');

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 6000);
  try {
    const url =
      `${PHOTON_ENDPOINT}?q=${encodeURIComponent(spec.q)}` +
      `&lat=${originLat.toFixed(5)}&lon=${originLng.toFixed(5)}` +
      `&bbox=${bbox}&limit=8&osm_tag=${encodeURIComponent(spec.tag)}`;
    const response = await fetch(url, {
      headers: { 'User-Agent': 'StayoraBengaluruApp/1.0' },
      signal: controller.signal,
    });
    if (!response.ok) {
      throw new Error(`Photon HTTP ${response.status}`);
    }
    const data = await response.json();
    const features = Array.isArray(data?.features) ? data.features : [];
    return features.map((f) => mapPhotonFeatureToPoi(f, spec.category)).filter(Boolean);
  } finally {
    clearTimeout(timer);
  }
}

async function queryAllPhotonParallel(lat, lng) {
  const settled = await Promise.allSettled(
    PHOTON_CATEGORY_QUERIES.map((spec) => queryPhotonCategory(lat, lng, spec))
  );
  const pois = [];
  let succeeded = 0;
  for (const item of settled) {
    if (item.status === 'fulfilled') {
      succeeded += 1;
      pois.push(...item.value);
    }
  }
  return { pois, succeeded };
}

export async function fetchNeighborhoodInsights(lat, lng, { forceRefresh = false } = {}) {
  const cacheKey = `${Number(lat).toFixed(3)},${Number(lng).toFixed(3)}`;

  if (!forceRefresh) {
    const cached = insightsCache.get(cacheKey);
    if (cached && Date.now() - cached.storedAt < cached.ttlMs) {
      return { ...cached.payload, cached: true };
    }

    if (mongoose.connection.readyState === 1) {
      const dbCached = await NeighborhoodCache.findOne({ gridKey: cacheKey }).lean();
      if (
        dbCached?.payload?.totalCount > 0 &&
        Date.now() - new Date(dbCached.storedAt).getTime() < CACHE_TTL_MS * 14
      ) {
        insightsCache.set(cacheKey, {
          storedAt: new Date(dbCached.storedAt).getTime(),
          ttlMs: CACHE_TTL_MS,
          payload: dbCached.payload,
        });
        return { ...dbCached.payload, cached: true };
      }
    }
  }

  if (inFlightLookups.has(cacheKey)) {
    return inFlightLookups.get(cacheKey);
  }

  const promise = (async () => {
    const overpassQuery = buildNeighborhoodOverpassQuery(lat, lng);

    // Query Overpass and 6 parallel Photon category endpoints concurrently
    const [overpassResult, photonResult] = await Promise.allSettled([
      queryOverpass(overpassQuery),
      queryAllPhotonParallel(lat, lng),
    ]);

    const overpassElements =
      overpassResult.status === 'fulfilled' ? overpassResult.value : [];
    const photonPois =
      photonResult.status === 'fulfilled' ? photonResult.value.pois : [];
    const photonOk =
      photonResult.status === 'fulfilled' && photonResult.value.succeeded > 0;
    const overpassOk = overpassResult.status === 'fulfilled';

    if (!overpassOk && !photonOk) {
      return {
        status: 'temporarily_unavailable',
        categories: createEmptyCategories(),
        totalCount: 0,
        fetchedAt: new Date().toISOString(),
        source: 'OpenStreetMap (Overpass & Photon)',
        license: 'ODbL-1.0',
        cached: false,
      };
    }

    const rawPois = [
      ...overpassElements.map(classifyOsmPoi).filter(Boolean),
      ...photonPois,
    ];
    const payload = summarizeNeighborhoodElements(rawPois, lat, lng, 5);
    payload.status = overpassOk ? 'complete' : 'partial';

    const ttlMs = overpassOk ? CACHE_TTL_MS : PARTIAL_CACHE_TTL_MS;
    if (payload.totalCount > 0) {
      insightsCache.set(cacheKey, { storedAt: Date.now(), ttlMs, payload });
      if (overpassOk && mongoose.connection.readyState === 1) {
        await NeighborhoodCache.updateOne(
          { gridKey: cacheKey },
          { $set: { payload, storedAt: new Date() } },
          { upsert: true }
        ).catch(() => {});
      }
    }

    return { ...payload, cached: false };
  })().finally(() => {
    inFlightLookups.delete(cacheKey);
  });

  inFlightLookups.set(cacheKey, promise);
  return promise;
}
