import express, { type Express } from 'express';
import helmet from 'helmet';
import cors from 'cors';
import { config, type Config } from './config/env.js';
import { createApiRouter } from './routes.js';
import { createSessionMiddleware } from './config/session.js';
import { notFound } from './middleware/notFound.js';
import { errorHandler } from './middleware/errorHandler.js';

export interface AppOptions {
  /** Defaults to TRUST_PROXY from config; overridable for tests. */
  trustProxy?: Config['trustProxy'];
}

/** Builds the Express app. No DB connection or listen here, so tests can import it. */
export function createApp({ trustProxy = config.trustProxy }: AppOptions = {}): Express {
  const app = express();

  // Which proxies to trust for X-Forwarded-For, so req.ip is the real client IP
  // (rate limiting and audit logs depend on it). See TRUST_PROXY in .env.example.
  app.set('trust proxy', trustProxy);

  app.use(helmet());
  app.use(cors({ origin: [...config.clientOrigins], credentials: true }));
  // Admin content (e.g. a long privacy policy in three languages) can exceed the public limit.
  app.use('/api/v1/admin', express.json({ limit: '1mb' }));
  app.use(express.json({ limit: '100kb' }));
  app.use('/api/v1', createSessionMiddleware());

  // Built per app so each app (and each test) gets fresh rate-limit counters.
  app.use('/api/v1', createApiRouter());

  app.use(notFound);
  app.use(errorHandler);

  return app;
}
