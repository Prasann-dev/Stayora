import assert from 'node:assert/strict';
import test from 'node:test';
import { recommendPgs, scorePgMatch } from './stayoraMatcher.js';

const HEBBAL_IDEAL = {
  _id: 'pg1',
  name: 'Hebbal Ideal Hostel',
  locality: 'Hebbal',
  monthlyRent: 9500,
  sharingTypes: ['Single', 'Double'],
  amenities: ['Wi-Fi', 'Meals included', 'Washing machine', 'Power backup'],
  location: { lat: 13.0358, lng: 77.597 },
  ratingAverage: 4.5,
  reviewCount: 4,
};

const WHITEFIELD_EXPENSIVE = {
  _id: 'pg2',
  name: 'Whitefield Luxury Suites',
  locality: 'Whitefield',
  monthlyRent: 18500,
  sharingTypes: ['Single'],
  amenities: ['Wi-Fi', 'Air conditioning'],
  location: { lat: 12.9698, lng: 77.7499 },
  ratingAverage: 4.1,
  reviewCount: 2,
};

test('scorePgMatch assigns 100% score and clear explanations for an exact match', () => {
  const res = scorePgMatch(HEBBAL_IDEAL, {
    budget: 10000,
    area: 'Hebbal',
    sharingType: 'Double',
    foodPref: 'included',
    maxDistanceKm: 3,
    requiredAmenities: ['Wi-Fi', 'Washing machine'],
    referenceCoords: { lat: 13.0358, lng: 77.597 },
    referenceLabel: 'Hebbal',
  });

  assert.equal(res.matchScore, 100);
  assert.equal(res.tradeOffs.length, 0);
  assert.ok(res.matchReasons.some((r) => r.includes('Within ₹10,000 budget')));
  assert.ok(res.matchReasons.some((r) => r.includes('Located right in Hebbal')));
  assert.ok(res.matchReasons.some((r) => r.includes('Offers Double sharing')));
  assert.ok(res.matchReasons.some((r) => r.includes('Meals included')));
  assert.ok(res.matchReasons.some((r) => r.includes('Has all 2 required amenities')));
});

test('recommendPgs ranks better matches first and explains trade-offs', () => {
  const ranked = recommendPgs([WHITEFIELD_EXPENSIVE, HEBBAL_IDEAL], {
    budget: 10000,
    area: 'Hebbal',
    sharingType: 'Double',
    foodPref: 'included',
    maxDistanceKm: 5,
    requiredAmenities: ['Wi-Fi', 'Meals included'],
    referenceCoords: { lat: 13.0358, lng: 77.597 },
    referenceLabel: 'Hebbal',
  });

  assert.equal(ranked[0].pg._id, 'pg1');
  assert.ok(ranked[0].matchScore > ranked[1].matchScore);
  assert.ok(ranked[1].tradeOffs.some((t) => t.includes('Above budget')));
  assert.ok(ranked[1].tradeOffs.some((t) => t.includes('Only offers Single sharing')));
});
