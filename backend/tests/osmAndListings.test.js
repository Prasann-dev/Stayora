import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildBengaluruOverpassQuery,
  mapOsmElementToListing,
} from '../services/osmSyncService.js';

test('buildBengaluruOverpassQuery targets Bengaluru PG and hostel tags', () => {
  const query = buildBengaluruOverpassQuery();
  assert.ok(query.includes('"tourism"="hostel"'));
  assert.ok(query.includes('"amenity"="boarding_house"'));
  assert.ok(query.includes('12.8340,77.4601,13.1436,77.7840'));
});

test('mapOsmElementToListing keeps unavailable fields as Not provided or null and includes OSM attribution', () => {
  const listing = mapOsmElementToListing({
    type: 'node',
    id: 123456789,
    lat: 12.9784,
    lon: 77.6408,
    tags: {
      name: 'Indiranagar Hostel',
      tourism: 'hostel',
      'addr:suburb': 'Indiranagar',
      internet_access: 'wlan',
    },
  });

  assert.equal(listing.name, 'Indiranagar Hostel');
  assert.equal(listing.locality, 'Indiranagar');
  assert.equal(listing.address, 'Indiranagar, Bengaluru');
  assert.equal(listing.contactPhone, 'Not provided');
  assert.equal(listing.monthlyRent, null);
  assert.deepEqual(listing.photos, []);
  assert.deepEqual(listing.amenities, ['Wi-Fi']);
  assert.equal(listing.sourceType, 'openstreetmap');
  assert.equal(listing.license, 'ODbL-1.0');
  assert.equal(listing.sourceUrl, 'https://www.openstreetmap.org/node/123456789');
  assert.equal(listing.verificationStatus, 'osm_community');

  const sparse = mapOsmElementToListing({
    type: 'node',
    id: 987654321,
    lat: 12.9352,
    lon: 77.6245,
    tags: { name: 'Koramangala PG', tourism: 'hostel' },
  });
  assert.equal(sparse.locality, 'Not provided');
  assert.equal(sparse.address, 'Not provided');
});

test('mapOsmElementToListing skips non-accommodation POIs and nameless nodes', () => {
  assert.equal(
    mapOsmElementToListing({
      type: 'node',
      id: 99,
      lat: 12.97,
      lon: 77.6,
      tags: { name: 'PG Pharmacy', amenity: 'pharmacy' },
    }),
    null
  );
  assert.equal(
    mapOsmElementToListing({
      type: 'node',
      id: 100,
      lat: 12.97,
      lon: 77.6,
      tags: { tourism: 'hostel' },
    }),
    null
  );
});
