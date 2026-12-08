import dotenv from 'dotenv';
import mongoose from 'mongoose';
import { connectDB } from '../config/db.js';
import { syncOsmBengaluruPgs } from '../services/osmSyncService.js';

dotenv.config({ path: new URL('../.env', import.meta.url) });

async function run() {
  try {
    await connectDB();
    console.log('Connected to MongoDB. Querying OpenStreetMap Overpass API for Bengaluru...');
    const summary = await syncOsmBengaluruPgs();
    console.log('OpenStreetMap sync complete:', JSON.stringify(summary, null, 2));
  } catch (err) {
    console.error('OpenStreetMap sync failed:', err.message);
    process.exitCode = 1;
  } finally {
    await mongoose.disconnect();
  }
}

run();
