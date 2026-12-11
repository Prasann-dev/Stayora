import assert from 'node:assert/strict';
import test from 'node:test';
import {
  calculateDistanceKm,
  calculateMonthlyBudget,
  formatDistance,
  formatInr,
  getFoodStatus,
  parseCoordinatesText,
} from './formatters.js';

test('formatInr formats Indian rupee numbers and handles missing values', () => {
  assert.equal(formatInr(10500), '₹10,500');
  assert.equal(formatInr(null), 'Not provided');
});

test('getFoodStatus detects meals/food amenities accurately', () => {
  assert.equal(getFoodStatus(['Wi-Fi', 'Meals included']), 'Included');
  assert.equal(getFoodStatus(['Wi-Fi', 'Power backup']), 'Not included');
});

test('calculateDistanceKm computes distance between Bengaluru coordinates', () => {
  const km = calculateDistanceKm(12.9756, 77.6066, 13.0446, 77.621);
  assert.ok(km > 7 && km < 9);
  assert.equal(calculateDistanceKm(12.9756, 77.6066, null, 77.621), null);
});

test('calculateMonthlyBudget sums monthly recurring costs, deposit, and annual estimate', () => {
  const result = calculateMonthlyBudget({
    rent: 10000,
    deposit: 20000,
    food: 3000,
    electricity: 600,
    laundry: 400,
    transport: 1500,
    other: 500,
  });
  assert.deepEqual(result, {
    monthlyTotal: 16000,
    securityDeposit: 20000,
    annualCost: 192000,
  });

  // Negative or blank fields clamp cleanly to 0
  assert.deepEqual(calculateMonthlyBudget({ rent: -500, food: '' }), {
    monthlyTotal: 0,
    securityDeposit: 0,
    annualCost: 0,
  });
});

test('parseCoordinatesText extracts lat/lng from Google Maps links and coordinate pairs', () => {
  assert.deepEqual(
    parseCoordinatesText('https://www.google.com/maps/@12.9784,77.6408,16z'),
    { lat: 12.9784, lng: 77.6408 }
  );
  assert.deepEqual(
    parseCoordinatesText('https://www.google.com/maps/place/Test/data=!3d12.9352!4d77.6245'),
    { lat: 12.9352, lng: 77.6245 }
  );
  assert.deepEqual(parseCoordinatesText('12.9716, 77.5946'), {
    lat: 12.9716,
    lng: 77.5946,
  });
  assert.equal(parseCoordinatesText('invalid text'), null);
});

test('formatDistance displays meters below 1 km and kilometers otherwise', () => {
  assert.equal(formatDistance(0.35), '350 m');
  assert.equal(formatDistance(1.46), '1.5 km');
  assert.equal(formatDistance(null), '—');
});
