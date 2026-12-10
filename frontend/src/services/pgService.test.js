import assert from 'node:assert/strict';
import test from 'node:test';
import { resolveApiBase, resolveImageUrl } from './pgService.js';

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
