import assert from 'node:assert/strict';
import test from 'node:test';
import {
  clearPgNeighborhoodCache,
  fetchPgNeighborhood,
  getCachedPgNeighborhood,
  resolveApiBase,
  resolveImageUrl,
} from './pgService.js';

test('resolveApiBase always resolves under /api', () => {
  assert.equal(resolveApiBase(undefined), '/api');
  assert.equal(resolveApiBase(''), '/api');
  assert.equal(resolveApiBase('/api'), '/api');
  assert.equal(resolveApiBase('/api/'), '/api');
  assert.equal(resolveApiBase('http://localhost:5000'), 'http://localhost:5000/api');
  assert.equal(resolveApiBase('http://localhost:5000/'), 'http://localhost:5000/api');
  assert.equal(resolveApiBase('http://localhost:5000/api'), 'http://localhost:5000/api');
  assert.equal(resolveApiBase('http://localhost:5000/api/'), 'http://localhost:5000/api');
});

test('resolveImageUrl prepends backend origin for relative /uploads/ paths', () => {
  assert.equal(resolveImageUrl('/uploads/real-pg-room-iitb.jpg', undefined), '/uploads/real-pg-room-iitb.jpg');
  assert.equal(resolveImageUrl('/uploads/real-pg-room-iitb.jpg', '/api'), '/uploads/real-pg-room-iitb.jpg');
  assert.equal(
    resolveImageUrl('/uploads/real-pg-room-iitb.jpg', 'https://stayora-api.onrender.com'),
    'https://stayora-api.onrender.com/uploads/real-pg-room-iitb.jpg'
  );
  assert.equal(
    resolveImageUrl('/uploads/real-pg-room-iitb.jpg', 'https://stayora-api.onrender.com/api'),
    'https://stayora-api.onrender.com/uploads/real-pg-room-iitb.jpg'
  );
  assert.equal(
    resolveImageUrl('/uploads/real-pg-room-iitb.jpg', 'https://stayora-api.onrender.com/api/'),
    'https://stayora-api.onrender.com/uploads/real-pg-room-iitb.jpg'
  );
  assert.equal(
    resolveImageUrl('https://cdn.example.com/room.jpg', 'https://stayora-api.onrender.com/api'),
    'https://cdn.example.com/room.jpg'
  );
  assert.equal(resolveImageUrl('', 'https://stayora-api.onrender.com/api'), '');
});

test('fetchPgNeighborhood caches results and deduplicates concurrent requests', async () => {
  clearPgNeighborhoodCache();
  let calls = 0;
  const origFetch = globalThis.fetch;
  globalThis.fetch = async () => {
    calls += 1;
    return {
      ok: true,
      json: async () => ({
        data: {
          available: true,
          status: 'complete',
          totalCount: 3,
          categories: { bus_stops: [{ name: 'Test Stop' }] },
        },
      }),
    };
  };

  try {
    const [a, b] = await Promise.all([
      fetchPgNeighborhood('pg123'),
      fetchPgNeighborhood('pg123'),
    ]);
    assert.equal(calls, 1);
    assert.equal(a.totalCount, 3);
    assert.equal(b.totalCount, 3);

    const c = await fetchPgNeighborhood('pg123');
    assert.equal(calls, 1);
    assert.equal(c.totalCount, 3);
    assert.equal(getCachedPgNeighborhood('pg123')?.totalCount, 3);
  } finally {
    globalThis.fetch = origFetch;
    clearPgNeighborhoodCache();
  }
});
