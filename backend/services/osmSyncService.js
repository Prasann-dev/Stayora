import { PgListing } from '../models/PgListing.js';

const OVERPASS_ENDPOINTS = [
  'https://overpass-api.de/api/interpreter',
  'https://maps.mail.ru/osm/tools/overpass/api/interpreter',
];

// Bengaluru metro bounding box: South, West, North, East
const BENGALURU_BBOX = '12.8340,77.4601,13.1436,77.7840';

const EXCLUDED_AMENITIES = new Set([
  'school',
  'college',
  'university',
  'hospital',
  'clinic',
  'pharmacy',
  'restaurant',
  'cafe',
  'fast_food',
  'bank',
  'atm',
  'fuel',
  'bus_station',
  'parking',
  'place_of_worship',
]);

export function buildBengaluruOverpassQuery() {
  return `
[out:json][timeout:25];
(
  node["tourism"="hostel"](${BENGALURU_BBOX});
  way["tourism"="hostel"](${BENGALURU_BBOX});
  node["amenity"="boarding_house"](${BENGALURU_BBOX});
  way["amenity"="boarding_house"](${BENGALURU_BBOX});
  node["tourism"="guest_house"]["name"~"(^| )(PG|P\\\\.G\\\\.|Paying Guest)( |$)",i](${BENGALURU_BBOX});
  way["tourism"="guest_house"]["name"~"(^| )(PG|P\\\\.G\\\\.|Paying Guest)( |$)",i](${BENGALURU_BBOX});
);
out center;
`.trim();
}

export function mapOsmElementToListing(element) {
  const tags = element?.tags || {};
  const name = tags.name?.trim();
  const lat = element?.lat ?? element?.center?.lat;
  const lng = element?.lon ?? element?.center?.lon;

  if (!name || typeof lat !== 'number' || typeof lng !== 'number') {
    return null;
  }

  // Skip obvious non-accommodation POIs that happen to include "PG" in a name
  if (
    EXCLUDED_AMENITIES.has(tags.amenity) ||
    Boolean(tags.shop) ||
    Boolean(tags.highway) ||
    Boolean(tags.office)
  ) {
    return null;
  }

  const addressParts = [
    tags['addr:housenumber'],
    tags['addr:street'],
    tags['addr:suburb'] || tags['addr:neighbourhood'],
    tags['addr:city'] || 'Bengaluru',
    tags['addr:postcode'],
  ]
    .map((part) => part?.trim())
    .filter(Boolean);

  const address = tags['addr:full']?.trim() || (addressParts.length > 1 ? addressParts.join(', ') : 'Not provided');
  const locality =
    tags['addr:suburb']?.trim() ||
    tags['addr:neighbourhood']?.trim() ||
    tags['addr:place']?.trim() ||
    'Not provided';

  const contactPhone =
    tags['contact:phone']?.trim() ||
    tags.phone?.trim() ||
    tags['contact:mobile']?.trim() ||
    'Not provided';

  const contactEmail =
    tags['contact:email']?.trim() || tags.email?.trim() || 'Not provided';

  const website = tags['contact:website']?.trim() || tags.website?.trim() || null;

  const amenities = [];
  if (tags.internet_access === 'wlan' || tags.internet_access === 'yes') amenities.push('Wi-Fi');
  if (tags.air_conditioning === 'yes') amenities.push('Air conditioning');
  if (tags.wheelchair === 'yes') amenities.push('Wheelchair accessible');
  if (tags.female === 'yes' && tags.male !== 'yes') amenities.push('Women accommodation');
  if (tags.male === 'yes' && tags.female !== 'yes') amenities.push('Men accommodation');

  return {
    name,
    locality,
    address,
    city: 'Bengaluru',
    location: { lat, lng },
    monthlyRent: null,
    securityDeposit: null,
    sharingTypes: [],
    amenities,
    contactPhone,
    contactEmail,
    website,
    ownerName: tags.operator?.trim() || 'Not provided',
    photos: [],
    sourceType: 'openstreetmap',
    sourceName: 'OpenStreetMap',
    sourceUrl: `https://www.openstreetmap.org/${element.type}/${element.id}`,
    externalId: `osm:${element.type}/${element.id}`,
    license: 'ODbL-1.0',
    permissionGranted: true,
    verificationStatus: 'osm_community',
  };
}

export async function fetchOsmBengaluruElements({ fetchImpl = fetch } = {}) {
  const query = buildBengaluruOverpassQuery();
  const errors = [];

  for (const endpoint of OVERPASS_ENDPOINTS) {
    try {
      const response = await fetchImpl(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8',
          'User-Agent': 'StayoraBengaluruPG/0.1 (local development)',
        },
        body: new URLSearchParams({ data: query }).toString(),
      });

      const text = await response.text();
      if (!response.ok || text.trimStart().startsWith('<')) {
        throw new Error(`Overpass endpoint ${endpoint} error (${response.status}): ${text.slice(0, 260)}`);
      }

      const data = JSON.parse(text);
      return Array.isArray(data?.elements) ? data.elements : [];
    } catch (err) {
      errors.push(err.message);
    }
  }

  throw new Error(errors.join(' || ') || 'Failed to fetch OpenStreetMap Overpass data.');
}

export async function syncOsmBengaluruPgs({ fetchImpl = fetch } = {}) {
  const elements = await fetchOsmBengaluruElements({ fetchImpl });
  const mapped = elements.map(mapOsmElementToListing).filter(Boolean);

  let inserted = 0;
  let updated = 0;

  for (const record of mapped) {
    const result = await PgListing.updateOne(
      { externalId: record.externalId },
      {
        $set: {
          name: record.name,
          locality: record.locality,
          address: record.address,
          location: record.location,
          amenities: record.amenities,
          contactPhone: record.contactPhone,
          contactEmail: record.contactEmail,
          website: record.website,
          ownerName: record.ownerName,
          sourceUrl: record.sourceUrl,
          license: record.license,
          permissionGranted: record.permissionGranted,
        },
        $setOnInsert: {
          city: record.city,
          monthlyRent: record.monthlyRent,
          securityDeposit: record.securityDeposit,
          sharingTypes: record.sharingTypes,
          photos: record.photos,
          sourceType: record.sourceType,
          sourceName: record.sourceName,
          externalId: record.externalId,
          verificationStatus: record.verificationStatus,
          ratingAverage: null,
          reviewCount: 0,
        },
      },
      { upsert: true }
    );

    if (result.upsertedCount > 0) inserted += 1;
    else if (result.modifiedCount > 0) updated += 1;
  }

  return {
    fetchedElements: elements.length,
    eligibleRecords: mapped.length,
    inserted,
    updated,
  };
}
