import cors from 'cors';
import express, { Router } from 'express';
import helmet from 'helmet';
import { config } from './config.js';
import { errorHandler, notFound } from './lib/errors.js';
import { adminRouter } from './routes/admin.js';
import { adminAuthRouter } from './routes/adminAuth.js';
import { authRouter } from './routes/auth.js';
import { businessRouter } from './routes/business.js';
import { helpRouter } from './routes/help.js';
import { mediaFiles, uploadsRouter } from './routes/media.js';
import { meRouter } from './routes/me.js';
import { tasksRouter } from './routes/tasks.js';
import { userAuthRouter } from './routes/userAuth.js';
import { walletRouter } from './routes/wallet.js';
import { workRouter } from './routes/work.js';

function userApi() {
  const router = Router();
  router.use('/auth', userAuthRouter);
  router.use('/me', meRouter);
  router.use('/tasks', tasksRouter);
  router.use('/work', workRouter);
  router.use('/wallet', walletRouter);
  router.use('/help', helpRouter);
  router.use('/business', businessRouter);
  router.use('/uploads', uploadsRouter);
  return router;
}

function adminApi() {
  const router = Router();
  router.use('/auth', adminAuthRouter);
  router.use(adminRouter);
  return router;
}

export function createApp() {
  const app = express();
  // Behind one proxy in production, so rate limits see the real visitor.
  if (config.isProduction) app.set('trust proxy', 1);
  app.use(helmet());
  app.use(cors({ origin: config.corsOrigins }));
  app.use(express.json({ limit: '100kb' }));

  app.get('/api/health', (req, res) => res.json({ ok: true }));
  app.get('/api/v1/health', (req, res) => res.json({ ok: true, version: 'v1' }));

  app.use('/api/v1/media', mediaFiles);

  // Version 1: admin team, and users on the mobile app or web app.
  app.use('/api/v1/user', userApi());
  app.use('/api/v1/admin', adminApi());

  // Older paths, kept so a running app does not break during the switch.
  app.use('/api/auth', authRouter);
  app.use('/api/me', meRouter);
  app.use('/api/tasks', tasksRouter);
  app.use('/api/work', workRouter);
  app.use('/api/wallet', walletRouter);
  app.use('/api/help', helpRouter);
  app.use('/api/business', businessRouter);
  app.use('/api/admin', adminRouter);

  app.use((req, res, next) => next(notFound('Not found')));
  app.use(errorHandler);
  return app;
}
