import mongoose from 'mongoose';
import { haversineDistanceKm } from '../utils/pgHelpers.js';

const OVERPASS_ENDPOINTS = [
  'https://overpass.openstreetmap.fr/api/interpreter',
  'https://lz4.overpass-api.de/api/interpreter',
  'https://overpass-api.de/api/interpreter',
];

const PHOTON_ENDPOINT = 'https://photon.komoot.io/api/';
const GRID_STEP = 0.015;
const MAX_CACHE_DISTANCE_KM = 2.4;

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
const STALE_DB_TTL_MS = 14 * 24 * 60 * 60 * 1000;
const PARTIAL_CACHE_TTL_MS = 2 * 60 * 60 * 1000;
const insightsCache = new Map();
const inFlightLookups = new Map();

const neighborhoodCacheSchema = new mongoose.Schema(
  {
    gridKey: { type: String, required: true, unique: true, index: true },
    payload: { type: mongoose.Schema.Types.Mixed, required: true },
    rawPois: { type: [mongoose.Schema.Types.Mixed], default: [] },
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
  const dLat = 0.021;
  const dLng = 0.022;
  const bbox = [
    (originLat - dLat).toFixed(5),
    (originLng - dLng).toFixed(5),
    (originLat + dLat).toFixed(5),
    (originLng + dLng).toFixed(5),
  ].join(',');

  return `
[out:json][timeout:8][bbox:${bbox}];
(
  node["highway"="bus_stop"];
  node["amenity"="bus_station"];
  node["railway"="station"]["station"="subway"](around:5500,${originLat.toFixed(5)},${originLng.toFixed(5)});
  way["railway"="station"]["station"="subway"](around:5500,${originLat.toFixed(5)},${originLng.toFixed(5)});
  node["railway"="subway_entrance"](around:5500,${originLat.toFixed(5)},${originLng.toFixed(5)});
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

function snapCoord(value, step = GRID_STEP) {
  return Math.round(Number(value) / step) * step;
}

export function getNeighborhoodCellKey(lat, lng) {
  return `cell:${snapCoord(lat).toFixed(3)},${snapCoord(lng).toFixed(3)}`;
}

function getCandidateCacheKeys(lat, lng) {
  const baseLat = snapCoord(lat);
  const baseLng = snapCoord(lng);
  const keys = [
    `cell:${baseLat.toFixed(3)},${baseLng.toFixed(3)}`,
    `${Number(lat).toFixed(3)},${Number(lng).toFixed(3)}`,
  ];

  for (const dLat of [-GRID_STEP, 0, GRID_STEP]) {
    for (const dLng of [-GRID_STEP, 0, GRID_STEP]) {
      if (dLat === 0 && dLng === 0) continue;
      keys.push(`cell:${(baseLat + dLat).toFixed(3)},${(baseLng + dLng).toFixed(3)}`);
    }
  }
  return Array.from(new Set(keys));
}

function deduplicateRawPois(rawPois = []) {
  const byKey = new Map();
  for (const poi of rawPois) {
    if (!poi || !poi.category || !poi.name) continue;
    const key = `${poi.category}:${poi.name.toLowerCase().replace(/\s+/g, ' ')}`;
    if (!byKey.has(key)) {
      byKey.set(key, poi);
    }
  }
  return Array.from(byKey.values());
}

export function buildPayloadFromCacheEntry(entry, lat, lng) {
  if (!entry) return null;

  if (Array.isArray(entry.rawPois) && entry.rawPois.length > 0) {
    const filtered = entry.rawPois.filter((poi) => {
      const km = haversineDistanceKm(lat, lng, poi.lat, poi.lng);
      return poi.category === 'metro_stations' ? km <= 6.2 : km <= MAX_CACHE_DISTANCE_KM;
    });
    const summary = summarizeNeighborhoodElements(filtered, lat, lng, 5);
    if (summary.totalCount > 0) {
      return {
        ...summary,
        status: entry.payload?.status || 'complete',
        cached: true,
      };
    }
  }

  if (entry.payload?.totalCount > 0) {
    return { ...entry.payload, cached: true };
  }

  return null;
}

async function querySingleOverpassMirror(endpoint, query, controller) {
  const timer = setTimeout(() => controller.abort(), 5500);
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
  } finally {
    clearTimeout(timer);
  }
}

async function queryOverpass(query) {
  const controllers = OVERPASS_ENDPOINTS.map(() => new AbortController());
  try {
    const elements = await Promise.any(
      OVERPASS_ENDPOINTS.map((endpoint, idx) =>
        querySingleOverpassMirror(endpoint, query, controllers[idx]).then((res) => {
          controllers.forEach((ctrl, j) => {
            if (j !== idx) ctrl.abort();
          });
          return res;
        })
      )
    );
    return elements;
  } catch (err) {
    controllers.forEach((ctrl) => ctrl.abort());
    throw err?.errors?.[0] || err || new Error('Overpass unavailable');
  }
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
  const timer = setTimeout(() => controller.abort(), 2800);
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

async function fetchLiveNeighborhoodEntry(lat, lng) {
  const cellCenterLat = snapCoord(lat);
  const cellCenterLng = snapCoord(lng);
  const queryLat = Number.isFinite(cellCenterLat) ? cellCenterLat : Number(lat);
  const queryLng = Number.isFinite(cellCenterLng) ? cellCenterLng : Number(lng);
  const overpassQuery = buildNeighborhoodOverpassQuery(queryLat, queryLng);

  let overpassElements = [];
  let overpassOk = false;
  try {
    overpassElements = await queryOverpass(overpassQuery);
    overpassOk = true;
  } catch {
    overpassOk = false;
  }

  let photonPois = [];
  let photonOk = false;
  // Only fall back to Photon when Overpass mirrors are saturated so fast Overpass responses never wait on Photon timeouts
  if (!overpassOk || overpassElements.length === 0) {
    try {
      const fallback = await queryAllPhotonParallel(lat, lng);
      photonPois = fallback.pois;
      photonOk = fallback.succeeded > 0;
    } catch {
      photonOk = false;
    }
  }

  if (!overpassOk && !photonOk) {
    return null;
  }

  const rawPois = deduplicateRawPois([
    ...overpassElements.map(classifyOsmPoi).filter(Boolean),
    ...photonPois,
  ]);
  const payload = summarizeNeighborhoodElements(rawPois, lat, lng, 5);
  payload.status = overpassOk ? 'complete' : 'partial';

  return { rawPois, payload, overpassOk };
}

async function persistNeighborhoodCache(cellKey, entry) {
  const ttlMs = entry.overpassOk ? CACHE_TTL_MS : PARTIAL_CACHE_TTL_MS;
  const record = {
    storedAt: Date.now(),
    ttlMs,
    payload: entry.payload,
    rawPois: entry.rawPois,
  };
  insightsCache.set(cellKey, record);

  if (entry.payload.totalCount > 0 && mongoose.connection.readyState === 1) {
    await NeighborhoodCache.updateOne(
      { gridKey: cellKey },
      {
        $set: {
          'payload.status': entry.payload.status,
          'payload.totalCount': entry.payload.totalCount,
          'payload.fetchedAt': entry.payload.fetchedAt,
          'payload.source': entry.payload.source,
          'payload.license': entry.payload.license,
          'payload.categories': entry.payload.categories,
          rawPois: entry.rawPois,
          storedAt: new Date(),
        },
      },
      { upsert: true }
    ).catch(() => {});
  }
}

export async function fetchNeighborhoodInsights(lat, lng, { forceRefresh = false } = {}) {
  const cellKey = getNeighborhoodCellKey(lat, lng);
  const legacyKey = `${Number(lat).toFixed(3)},${Number(lng).toFixed(3)}`;

  if (!forceRefresh) {
    const candidateKeys = getCandidateCacheKeys(lat, lng);

    for (const key of candidateKeys) {
      const memEntry = insightsCache.get(key);
      if (memEntry && Date.now() - memEntry.storedAt < memEntry.ttlMs) {
        const hit = buildPayloadFromCacheEntry(memEntry, lat, lng);
        if (hit) {
          if (key !== cellKey && !inFlightLookups.has(cellKey)) {
            void fetchLiveNeighborhoodEntry(lat, lng).then((fresh) => {
              if (fresh) return persistNeighborhoodCache(cellKey, fresh);
              return null;
            });
          }
          return hit;
        }
      }
    }

    if (mongoose.connection.readyState === 1) {
      const dbDocs = await NeighborhoodCache.find({ gridKey: { $in: candidateKeys } }).lean();
      if (dbDocs.length > 0) {
        const exactDoc =
          dbDocs.find((d) => d.gridKey === cellKey) ||
          dbDocs.find((d) => d.gridKey === legacyKey) ||
          dbDocs[0];

        const ageMs = Date.now() - new Date(exactDoc.storedAt).getTime();
        if (ageMs < STALE_DB_TTL_MS) {
          const rebuilt = buildPayloadFromCacheEntry(exactDoc, lat, lng);
          if (rebuilt) {
            insightsCache.set(exactDoc.gridKey, {
              storedAt: new Date(exactDoc.storedAt).getTime(),
              ttlMs: CACHE_TTL_MS,
              payload: exactDoc.payload,
              rawPois: exactDoc.rawPois || [],
            });

            // Stale-while-revalidate: serve immediately and refresh quietly if aged or neighboring cell
            if (ageMs > CACHE_TTL_MS || (!exactDoc.rawPois?.length && exactDoc.gridKey !== cellKey)) {
              if (!inFlightLookups.has(cellKey)) {
                const bg = fetchLiveNeighborhoodEntry(lat, lng)
                  .then((fresh) => (fresh ? persistNeighborhoodCache(cellKey, fresh) : null))
                  .finally(() => inFlightLookups.delete(cellKey));
                inFlightLookups.set(cellKey, bg);
              }
            }

            return rebuilt;
          }
        }
      }
    }
  }

  if (inFlightLookups.has(cellKey)) {
    const res = await inFlightLookups.get(cellKey);
    if (res && res.totalCount > 0) {
      const mem = insightsCache.get(cellKey);
      return buildPayloadFromCacheEntry(mem, lat, lng) || { ...res, cached: true };
    }
  }

  const promise = (async () => {
    const live = await fetchLiveNeighborhoodEntry(lat, lng);
    if (!live) {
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

    await persistNeighborhoodCache(cellKey, live);
    return { ...live.payload, cached: false };
  })().finally(() => {
    inFlightLookups.delete(cellKey);
  });

  inFlightLookups.set(cellKey, promise);
  return promise;
}

export async function warmNeighborhoodCells(coordsList = []) {
  if (mongoose.connection.readyState !== 1) return;

  const uniqueCells = new Map();
  for (const item of coordsList) {
    const lat = item?.lat;
    const lng = item?.lng;
    if (typeof lat !== 'number' || typeof lng !== 'number') continue;
    const key = getNeighborhoodCellKey(lat, lng);
    if (!uniqueCells.has(key)) {
      uniqueCells.set(key, { key, lat, lng });
    }
  }

  const keys = Array.from(uniqueCells.keys());
  if (keys.length === 0) return;

  const existing = await NeighborhoodCache.find({
    gridKey: { $in: keys },
    rawPois: { $exists: true, $ne: [] },
  })
    .select('gridKey storedAt')
    .lean();
  const freshSet = new Set(
    existing
      .filter((doc) => Date.now() - new Date(doc.storedAt).getTime() < CACHE_TTL_MS)
      .map((doc) => doc.gridKey)
  );

  for (const cell of uniqueCells.values()) {
    if (freshSet.has(cell.key)) continue;
    try {
      await fetchNeighborhoodInsights(cell.lat, cell.lng);
    } catch {
      // Ignore transient upstream limits during background warmup
    }
    await new Promise((resolve) => setTimeout(resolve, 900));
  }
}
