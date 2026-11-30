import { Router } from 'express';
import { getDbStatus } from '../../config/db.js';

export const healthRouter = Router();

/**
 * Always 200 while the process is up, so Cloud Run doesn't restart a
 * healthy container during a brief Atlas blip. `db` reports the real state.
 */
healthRouter.get('/', (_req, res) => {
  res.set('Cache-Control', 'no-store');
  res.json({
    data: {
      status: 'ok',
      db: getDbStatus(),
      uptime: Math.round(process.uptime()), // seconds
    },
  });
});
