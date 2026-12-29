import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import { config } from './config.js';
import { errorHandler, notFound } from './lib/errors.js';
import { adminRouter } from './routes/admin.js';
import { authRouter } from './routes/auth.js';
import { businessRouter } from './routes/business.js';
import { helpRouter } from './routes/help.js';
import { meRouter } from './routes/me.js';
import { tasksRouter } from './routes/tasks.js';
import { walletRouter } from './routes/wallet.js';
import { workRouter } from './routes/work.js';

export function createApp() {
  const app = express();
  // Behind one proxy in production, so rate limits see the real visitor.
  if (config.isProduction) app.set('trust proxy', 1);
  app.use(helmet());
  app.use(cors({ origin: config.corsOrigins }));
  app.use(express.json({ limit: '100kb' }));

  app.get('/api/health', (req, res) => res.json({ ok: true }));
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
