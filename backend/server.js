import fs from 'node:fs';
import dotenv from 'dotenv';
import express from 'express';
import cors from 'cors';
import { checkDbHealth, connectDB } from './config/db.js';
import { ensureEnvAdminUser } from './controllers/authController.js';
import { PgListing } from './models/PgListing.js';
import adminRoutes from './routes/adminRoutes.js';
import authRoutes from './routes/authRoutes.js';
import pgRoutes from './routes/pgRoutes.js';
import studentRoutes from './routes/studentRoutes.js';
import { warmNeighborhoodCells } from './services/neighborhoodService.js';
import { PUBLIC_VERIFICATION_STATUSES, UPLOADS_DIR } from './utils/pgHelpers.js';

// Load backend/.env regardless of the working directory used to launch node
dotenv.config({ path: new URL('./.env', import.meta.url) });

const app = express();
const PORT = process.env.PORT || 5000;
const allowedOrigin = process.env.CLIENT_ORIGIN
  ? process.env.CLIENT_ORIGIN.split(',').map((origin) => origin.trim())
  : ['http://localhost:5173', 'http://127.0.0.1:5173'];

fs.mkdirSync(UPLOADS_DIR, { recursive: true });

app.use(cors({ origin: allowedOrigin, credentials: true }));
app.use(express.json({ limit: '12mb' }));
app.use('/uploads', express.static(UPLOADS_DIR, { maxAge: '7d', etag: true }));

async function healthCheck(_req, res) {
  try {
    const database = await checkDbHealth();
    const statusCode = database.connected ? 200 : 503;

    return res.status(statusCode).json({
      status: database.connected ? 'ok' : 'degraded',
      service: 'stayora-backend',
      database,
      timestamp: new Date().toISOString(),
    });
  } catch (err) {
    return res.status(503).json({
      status: 'degraded',
      service: 'stayora-backend',
      database: {
        connected: false,
        status: 'error',
        message: err.message,
      },
      timestamp: new Date().toISOString(),
    });
  }
}

app.get('/health', healthCheck);
app.get('/api/health', healthCheck);

app.use('/api/auth', authRoutes);
app.use('/api/student', studentRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api', pgRoutes);

async function startServer() {
  try {
    const conn = await connectDB();
    await ensureEnvAdminUser();
    console.log(
      `MongoDB connected: ${conn.connection.host}:${conn.connection.port}/${conn.connection.name}`
    );

    app.listen(PORT, () => {
      console.log(`Server listening on port ${PORT}`);
      setTimeout(() => {
        PgListing.find({
          verificationStatus: { $in: PUBLIC_VERIFICATION_STATUSES },
          'location.lat': { $type: 'number' },
          'location.lng': { $type: 'number' },
        })
          .select('location')
          .lean()
          .then((docs) => warmNeighborhoodCells(docs.map((d) => d.location)))
          .catch(() => {});
      }, 1500);
    });
  } catch (err) {
    console.error('Failed to start backend server:', err.message);
    process.exit(1);
  }
}

startServer();
