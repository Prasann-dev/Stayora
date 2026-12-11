import assert from 'node:assert/strict';
import test from 'node:test';
import { buildPgRules } from './pgRules.js';

test('buildPgRules returns all 8 required policy sections with dynamic PG facts', () => {
  const rules = buildPgRules({
    genderType: 'Girls',
    monthlyRent: 11500,
    securityDeposit: 20000,
    amenities: ['Wi-Fi', 'Meals included'],
  });

  const ids = rules.map((r) => r.id);
  assert.deepEqual(ids, [
    'visitors',
    'timings',
    'food',
    'cleanliness',
    'payments',
    'deposit',
    'cancellation',
    'policies',
  ]);

  assert.match(rules[0].points[0], /Girls residence/);
  assert.equal(rules[2].badge, 'Meals Included');
  assert.match(rules[4].points[0], /₹11,500/);
  assert.match(rules[5].points[0], /₹20,000/);
});
