import express, { type Express } from 'express';
import helmet from 'helmet';
import cors from 'cors';
import { config } from './config/env.js';
import { apiRouter } from './routes.js';
import { notFound } from './middleware/notFound.js';
import { errorHandler } from './middleware/errorHandler.js';

/** Builds the Express app. No DB connection or listen here, so tests can import it. */
export function createApp(): Express {
  const app = express();

  // Cloud Run sits behind one proxy hop; this makes req.ip the real client IP
  // (needed for rate limiting).
  app.set('trust proxy', 1);

  app.use(helmet());
  app.use(cors({ origin: [...config.clientOrigins], credentials: true }));
  app.use(express.json({ limit: '100kb' }));

  app.use('/api/v1', apiRouter);

  app.use(notFound);
  app.use(errorHandler);

  return app;
}
