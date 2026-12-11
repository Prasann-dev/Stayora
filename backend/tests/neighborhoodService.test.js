import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildNeighborhoodOverpassQuery,
  buildPayloadFromCacheEntry,
  classifyOsmPoi,
  getNeighborhoodCellKey,
  mapPhotonFeatureToPoi,
  summarizeNeighborhoodElements,
} from '../services/neighborhoodService.js';

test('buildNeighborhoodOverpassQuery targets all six requested amenity categories', () => {
  const query = buildNeighborhoodOverpassQuery(12.9716, 77.5946);
  assert.match(query, /bus_stop/);
  assert.match(query, /subway/);
  assert.match(query, /hospital/);
  assert.match(query, /supermarket/);
  assert.match(query, /restaurant/);
  assert.match(query, /college/);
  assert.match(query, /\[bbox:12\.\d+,77\.\d+,12\.\d+,77\.\d+\]/);
});

test('classifyOsmPoi maps each OSM POI category and skips unnamed items', () => {
  assert.equal(classifyOsmPoi({ type: 'node', id: 1, lat: 12.97, lon: 77.6, tags: { highway: 'bus_stop' } }), null);

  assert.equal(
    classifyOsmPoi({ type: 'node', id: 2, lat: 12.97, lon: 77.6, tags: { name: 'Indiranagar Metro', railway: 'station', station: 'subway' } }).category,
    'metro_stations'
  );
  assert.equal(
    classifyOsmPoi({ type: 'node', id: 3, lat: 12.97, lon: 77.6, tags: { name: 'CMH Bus Stop', highway: 'bus_stop' } }).category,
    'bus_stops'
  );
  assert.equal(
    classifyOsmPoi({ type: 'way', id: 4, center: { lat: 12.97, lon: 77.6 }, tags: { name: 'Chinmaya Mission Hospital', amenity: 'hospital' } }).category,
    'hospitals'
  );
  assert.equal(
    classifyOsmPoi({ type: 'node', id: 5, lat: 12.97, lon: 77.6, tags: { name: 'More Supermarket', shop: 'supermarket' } }).category,
    'grocery_stores'
  );
  assert.equal(
    classifyOsmPoi({ type: 'node', id: 6, lat: 12.97, lon: 77.6, tags: { name: 'MTR Restaurant', amenity: 'restaurant' } }).category,
    'restaurants'
  );
  assert.equal(
    classifyOsmPoi({ type: 'way', id: 7, center: { lat: 12.97, lon: 77.6 }, tags: { name: 'St Josephs College', amenity: 'college' } }).category,
    'colleges'
  );
});

test('summarizeNeighborhoodElements deduplicates by name and sorts closest first', () => {
  const originLat = 12.9784;
  const originLng = 77.6408;
  const elements = [
    { type: 'node', id: 10, lat: 12.9900, lon: 77.6408, tags: { name: 'Domlur Bus Stop', highway: 'bus_stop' } },
    { type: 'node', id: 11, lat: 12.9790, lon: 77.6410, tags: { name: 'CMH Bus Stop', highway: 'bus_stop' } },
    { type: 'node', id: 12, lat: 12.9850, lon: 77.6420, tags: { name: 'CMH Bus Stop', highway: 'bus_stop' } },
    { type: 'node', id: 13, lat: 12.9786, lon: 77.6412, tags: { name: 'Indiranagar', railway: 'station', station: 'subway' } },
  ];

  const summary = summarizeNeighborhoodElements(elements, originLat, originLng, 5);
  assert.equal(summary.categories.bus_stops.length, 2);
  assert.equal(summary.categories.bus_stops[0].name, 'CMH Bus Stop');
  assert.ok(summary.categories.bus_stops[0].distanceMeters < summary.categories.bus_stops[1].distanceMeters);
  assert.equal(summary.categories.metro_stations.length, 1);
  assert.equal(summary.totalCount, 3);
  assert.match(summary.source, /OpenStreetMap/);
});

test('mapPhotonFeatureToPoi normalizes Photon GeoJSON features and rejects invalid ones', () => {
  assert.equal(mapPhotonFeatureToPoi({ geometry: { coordinates: [77.6, 12.9] }, properties: {} }, 'hospitals'), null);

  const poi = mapPhotonFeatureToPoi(
    {
      geometry: { coordinates: [77.6202, 12.9293] },
      properties: {
        osm_type: 'N',
        osm_id: 99123,
        name: "St. John's Hospital",
        street: 'Sarjapur Road',
        suburb: 'Koramangala',
        city: 'Bengaluru',
        osm_value: 'hospital',
      },
    },
    'hospitals'
  );
  assert.equal(poi.category, 'hospitals');
  assert.equal(poi.name, "St. John's Hospital");
  assert.equal(poi.lat, 12.9293);
  assert.equal(poi.lng, 77.6202);
  assert.match(poi.address, /Koramangala/);
});

test('getNeighborhoodCellKey and buildPayloadFromCacheEntry recompute exact distances from shared rawPois', () => {
  assert.equal(getNeighborhoodCellKey(12.9716, 77.5946), getNeighborhoodCellKey(12.974, 77.596));
  const entry = {
    payload: { status: 'complete', totalCount: 1 },
    rawPois: [
      { id: 'n:1', category: 'bus_stops', name: 'Hebbal Flyover Stop', lat: 13.036, lng: 77.597, subType: 'bus_stop', address: 'Hebbal' },
      { id: 'n:2', category: 'metro_stations', name: 'Nagawara Metro', lat: 13.044, lng: 77.62, subType: 'subway', address: 'ORR' },
    ],
  };
  const rebuilt = buildPayloadFromCacheEntry(entry, 13.0358, 77.597);
  assert.equal(rebuilt.cached, true);
  assert.equal(rebuilt.totalCount, 2);
  assert.ok(rebuilt.categories.bus_stops[0].distanceMeters < 100);
});
