import test from 'node:test';
import assert from 'node:assert/strict';
import { requireAdmin } from '../middleware/authMiddleware.js';
import { signJwt, verifyJwt } from '../utils/jwt.js';
import { buildRatingBreakdown } from '../utils/pgHelpers.js';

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

test('signJwt and verifyJwt validate HS256 admin tokens and reject tampering', () => {
  const prev = process.env.JWT_SECRET;
  process.env.JWT_SECRET = 'unit-test-secret-key';

  try {
    const token = signJwt({ role: 'admin', email: 'admin@stayora.local' });
    const decoded = verifyJwt(token);
    assert.equal(decoded.role, 'admin');
    assert.equal(decoded.email, 'admin@stayora.local');

    assert.throws(() => verifyJwt(`${token}tampered`), {
      message: 'Invalid token signature.',
    });
  } finally {
    if (prev !== undefined) process.env.JWT_SECRET = prev;
    else delete process.env.JWT_SECRET;
  }
});

test('requireAdmin blocks missing or non-admin tokens and passes valid admin JWT', () => {
  const prev = process.env.JWT_SECRET;
  process.env.JWT_SECRET = 'unit-test-secret-key';

  try {
    const missingRes = createMockRes();
    let nextCalled = false;
    requireAdmin({ headers: {} }, missingRes, () => {
      nextCalled = true;
    });
    assert.equal(nextCalled, false);
    assert.equal(missingRes.statusCode, 401);

    const userToken = signJwt({ role: 'user' });
    const forbiddenRes = createMockRes();
    requireAdmin({ headers: { authorization: `Bearer ${userToken}` } }, forbiddenRes, () => {
      nextCalled = true;
    });
    assert.equal(nextCalled, false);
    assert.equal(forbiddenRes.statusCode, 403);

    const adminToken = signJwt({ role: 'admin', email: 'admin@stayora.local' });
    const okReq = { headers: { authorization: `Bearer ${adminToken}` } };
    const okRes = createMockRes();
    requireAdmin(okReq, okRes, () => {
      nextCalled = true;
    });
    assert.equal(nextCalled, true);
    assert.equal(okReq.admin.role, 'admin');
  } finally {
    if (prev !== undefined) process.env.JWT_SECRET = prev;
    else delete process.env.JWT_SECRET;
  }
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
