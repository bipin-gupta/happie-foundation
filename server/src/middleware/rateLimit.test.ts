import { describe, expect, it } from 'vitest';
import express from 'express';
import request from 'supertest';
import { createRateLimiter } from './rateLimit.js';
import { errorHandler } from './errorHandler.js';

describe('createRateLimiter', () => {
  it('returns 429 RATE_LIMITED once the limit is exceeded', async () => {
    const app = express();
    app.get('/limited', createRateLimiter({ windowMs: 60_000, limit: 2 }), (_req, res) => {
      res.json({ data: 'ok' });
    });
    app.use(errorHandler);

    const agent = request(app);
    expect((await agent.get('/limited')).status).toBe(200);
    expect((await agent.get('/limited')).status).toBe(200);

    const res = await agent.get('/limited');
    expect(res.status).toBe(429);
    expect(res.body.error.code).toBe('RATE_LIMITED');
  });
});
