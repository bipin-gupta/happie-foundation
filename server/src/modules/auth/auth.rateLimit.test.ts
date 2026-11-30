import { afterEach, describe, expect, it, vi } from 'vitest';
import express from 'express';
import request from 'supertest';
import { createLoginLimiters } from './auth.rateLimit.js';
import { errorHandler } from '../../middleware/errorHandler.js';

/** Minimal app: the real login limiters in front of a handler that always fails. */
function buildApp(trustProxy: false | number) {
  const app = express();
  app.set('trust proxy', trustProxy);
  app.use(express.json());
  app.post('/login', ...createLoginLimiters(), (_req, res) => {
    res.status(401).json({ error: { code: 'INVALID_CREDENTIALS', message: 'x' } });
  });
  app.use(errorHandler);
  return app;
}

function attempt(app: express.Express, forwardedFor: string, email = 'a@example.org') {
  return request(app).post('/login').set('X-Forwarded-For', forwardedFor).send({ email, password: 'x' });
}

describe('login limiters and trust proxy', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('keys on the forwarded client IP when trust proxy is set', async () => {
    const app = buildApp(1);
    for (let i = 0; i < 5; i++) expect((await attempt(app, '203.0.113.10')).status).toBe(401);

    expect((await attempt(app, '203.0.113.10')).status).toBe(429);
    // Another client behind the same proxy has its own counter.
    expect((await attempt(app, '203.0.113.20')).status).toBe(401);
  });

  it('uses only the hop added by the trusted proxy, not client-supplied values', async () => {
    const app = buildApp(1);
    // With 1 trusted hop, req.ip is the right-most entry; a spoofed left entry is ignored.
    for (let i = 0; i < 5; i++) {
      expect((await attempt(app, `198.51.100.${i}, 203.0.113.10`)).status).toBe(401);
    }
    expect((await attempt(app, '198.51.100.99, 203.0.113.10')).status).toBe(429);
  });

  it('ignores X-Forwarded-For when trust proxy is off', async () => {
    // express-rate-limit warns about the unexpected header; that's expected here.
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const app = buildApp(false);
    for (let i = 0; i < 5; i++) expect((await attempt(app, `203.0.113.${i}`)).status).toBe(401);

    // Every request comes from the same socket IP, so changing the header doesn't help.
    expect((await attempt(app, '203.0.113.200')).status).toBe(429);
  });

  it('applies the per-IP limit of 20 across different emails', async () => {
    const app = buildApp(1);
    for (let i = 0; i < 20; i++) {
      expect((await attempt(app, '203.0.113.10', `user${i}@example.org`)).status).toBe(401);
    }
    expect((await attempt(app, '203.0.113.10', 'fresh@example.org')).status).toBe(429);
    expect((await attempt(app, '203.0.113.11', 'fresh@example.org')).status).toBe(401);
  });
});
