import test from 'node:test';
import assert from 'node:assert/strict';
import { requireRole } from '../middleware/authMiddleware.js';
import { signJwt, verifyJwt } from '../utils/jwt.js';
import { hashPassword, verifyPassword } from '../utils/password.js';
import { buildEditablePgUpdates, buildRatingBreakdown } from '../utils/pgHelpers.js';
import { haversineDistanceKm } from '../controllers/pgController.js';

function createMockRes() {
  return {
    statusCode: 200,
    body: null,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(payload) {
      this.body = payload;
      return this;
    },
  };
}

test('signJwt and verifyJwt validate HS256 user tokens and reject tampering', () => {
  const prev = process.env.JWT_SECRET;
  process.env.JWT_SECRET = 'unit-test-secret-key';

  try {
    const token = signJwt({ sub: '507f1f77bcf86cd799439011', role: 'owner', email: 'owner@stayora.local' });
    const decoded = verifyJwt(token);
    assert.equal(decoded.role, 'owner');
    assert.equal(decoded.sub, '507f1f77bcf86cd799439011');

    assert.throws(() => verifyJwt(`${token}tampered`), {
      message: 'Invalid token signature.',
    });
  } finally {
    if (prev !== undefined) process.env.JWT_SECRET = prev;
    else delete process.env.JWT_SECRET;
  }
});

test('hashPassword and verifyPassword verify matching passwords and reject wrong ones', () => {
  const hash = hashPassword('Stayora@2026');
  assert.equal(verifyPassword('Stayora@2026', hash), true);
  assert.equal(verifyPassword('wrong-password', hash), false);
});

test('requireRole enforces strict RBAC between student, owner, and admin', () => {
  const adminOnly = requireRole('admin');
  const ownerOnly = requireRole('owner');

  const unauthRes = createMockRes();
  let nextCalled = false;
  adminOnly({}, unauthRes, () => {
    nextCalled = true;
  });
  assert.equal(nextCalled, false);
  assert.equal(unauthRes.statusCode, 401);

  const studentForbiddenRes = createMockRes();
  adminOnly({ user: { role: 'student' } }, studentForbiddenRes, () => {
    nextCalled = true;
  });
  assert.equal(nextCalled, false);
  assert.equal(studentForbiddenRes.statusCode, 403);

  const studentOwnerRes = createMockRes();
  ownerOnly({ user: { role: 'student' } }, studentOwnerRes, () => {
    nextCalled = true;
  });
  assert.equal(nextCalled, false);
  assert.equal(studentOwnerRes.statusCode, 403);

  const okRes = createMockRes();
  ownerOnly({ user: { role: 'owner' } }, okRes, () => {
    nextCalled = true;
  });
  assert.equal(nextCalled, true);
});

test('buildEditablePgUpdates isolates admin-only verification fields from owners', () => {
  const ownerUpdates = buildEditablePgUpdates(
    {
      name: 'Sunrise PG',
      monthlyRent: 9500,
      availableBeds: 6,
      verificationStatus: 'verified',
      rejectionReason: 'bypass attempt',
    },
    { allowAdminFields: false }
  );

  assert.equal(ownerUpdates.name, 'Sunrise PG');
  assert.equal(ownerUpdates.monthlyRent, 9500);
  assert.equal(ownerUpdates.availableBeds, 6);
  assert.equal('verificationStatus' in ownerUpdates, false);
  assert.equal('rejectionReason' in ownerUpdates, false);

  const adminUpdates = buildEditablePgUpdates(
    { verificationStatus: 'verified', rejectionReason: '' },
    { allowAdminFields: true }
  );
  assert.equal(adminUpdates.verificationStatus, 'verified');
});

test('buildRatingBreakdown counts 1 to 5 star public reviews accurately', () => {
  const counts = buildRatingBreakdown([
    { rating: 5 },
    { rating: 5 },
    { rating: 4 },
    { rating: 2 },
  ]);
  assert.deepEqual(counts, { 5: 2, 4: 1, 3: 0, 2: 1, 1: 0 });
});

test('haversineDistanceKm computes realistic distance between Bengaluru neighborhoods', () => {
  assert.equal(haversineDistanceKm(12.9352, 77.6245, 12.9352, 77.6245), 0);
  const km = haversineDistanceKm(12.9352, 77.6245, 12.9719, 77.6412);
  assert.ok(km > 3.5 && km < 5.5, `Expected ~4.5 km, got ${km}`);
});
