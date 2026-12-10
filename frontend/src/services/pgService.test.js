import assert from 'node:assert/strict';
import test from 'node:test';
import { resolveApiBase } from './pgService.js';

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
