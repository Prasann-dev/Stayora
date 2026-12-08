import mongoose from 'mongoose';

/**
 * Connect to MongoDB using MONGO_URI from environment variables.
 * Fails fast if MONGO_URI is missing so credentials are never hardcoded.
 */
export async function connectDB() {
  const mongoUri = process.env.MONGO_URI?.trim();

  if (!mongoUri) {
    throw new Error('MONGO_URI environment variable is not set.');
  }

  return mongoose.connect(mongoUri, {
    serverSelectionTimeoutMS: 5000,
  });
}

/**
 * Verify active database connectivity with a live MongoDB ping.
 */
export async function checkDbHealth() {
  if (mongoose.connection.readyState !== 1 || !mongoose.connection.db) {
    return { connected: false, status: 'disconnected' };
  }

  await mongoose.connection.db.admin().ping();

  return {
    connected: true,
    status: 'connected',
    database: mongoose.connection.name,
    host: mongoose.connection.host,
    port: mongoose.connection.port,
  };
}
