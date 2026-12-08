import test from 'node:test';
import assert from 'node:assert/strict';
import { checkDbHealth, connectDB } from '../config/db.js';

test('connectDB rejects when MONGO_URI is missing', async () => {
  const previousUri = process.env.MONGO_URI;
  delete process.env.MONGO_URI;

  try {
    await assert.rejects(() => connectDB(), {
      message: 'MONGO_URI environment variable is not set.',
    });
  } finally {
    if (previousUri !== undefined) {
      process.env.MONGO_URI = previousUri;
    }
  }
});

test('checkDbHealth reports disconnected before connecting', async () => {
  const health = await checkDbHealth();
  assert.deepEqual(health, { connected: false, status: 'disconnected' });
});
