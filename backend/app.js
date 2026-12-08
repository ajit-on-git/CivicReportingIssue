import express from 'express';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import path from 'path';
import fs from 'fs';
import authRoutes from './routes/authRoutes.js';
import complaintRoutes from './routes/complaintRoutes.js';
import adminRoutes from './routes/adminRoutes.js';
import workerRoutes from './routes/workerRoutes.js';
import feedbackRoutes from './routes/feedbackRoutes.js';
import notificationRoutes from './routes/notificationRoutes.js';
import dbAdapter from './services/dbAdapter.js';
import { notifySlaEscalation } from './services/notificationService.js';
import { errorHandler, notFound } from './middleware/errorMiddleware.js';
import { connectDatabase } from './config/db.js';

let slaMonitorStarted = false;
function startSlaMonitor() {
  if (slaMonitorStarted || process.env.NODE_ENV === 'test') return;
  slaMonitorStarted = true;
  const runPass = async () => {
    try {
      const escalated = await dbAdapter.runSlaEscalationPass();
      for (const c of escalated) {
        await notifySlaEscalation(c);
      }
    } catch {
      // Ignore transient errors
    }
  };
  const timer = setInterval(runPass, 10 * 60 * 1000);
  if (typeof timer.unref === 'function') timer.unref();
}

export function buildAllowedOrigins() {
  const origins = new Set([
    'http://localhost:3000',
    'http://localhost:5173',
    'http://127.0.0.1:3000',
  ]);
  if (process.env.CLIENT_URL) origins.add(process.env.CLIENT_URL.replace(/\/$/, ''));
  if (process.env.APP_URL) origins.add(process.env.APP_URL.replace(/\/$/, ''));
  return origins;
}

export async function createBackendApp({ mountNotFound = false } = {}) {
  await connectDatabase();

  const app = express();
  app.set('trust proxy', 1);

  const allowedOrigins = buildAllowedOrigins();
  app.use(
    cors({
      origin: (origin, callback) => {
        if (!origin) return callback(null, true);
        if (allowedOrigins.has(origin) || origin.endsWith('.run.app')) {
          return callback(null, true);
        }
        return callback(null, false);
      },
      credentials: true,
    })
  );

  app.use(express.json({ limit: '2mb' }));
  app.use(express.urlencoded({ extended: true, limit: '2mb' }));
  app.use(cookieParser());

  // Serve confined local uploaded photographs when Cloudinary is not configured
  const uploadsDir = path.resolve(process.cwd(), 'uploads');
  if (!fs.existsSync(uploadsDir)) {
    fs.mkdirSync(uploadsDir, { recursive: true });
  }
  app.use(
    '/uploads',
    express.static(uploadsDir, {
      dotfiles: 'deny',
      index: false,
    })
  );

  // Health check
  app.get('/api/health', (_req, res) => {
    res.json({ success: true, message: 'CivicConnect API operational' });
  });

  // REST API routes
  app.use('/api/auth', authRoutes);
  app.use('/api/complaints', complaintRoutes);
  app.use('/api/admin', adminRoutes);
  app.use('/api/worker', workerRoutes);
  app.use('/api/feedback', feedbackRoutes);
  app.use('/api/notifications', notificationRoutes);

  startSlaMonitor();

  // Return JSON 404 for unknown API paths
  app.use('/api', notFound);

  if (mountNotFound) {
    app.use(notFound);
  }
  app.use(errorHandler);

  return app;
}

export default createBackendApp;
