import { describe, expect, it } from 'vitest';
import express from 'express';
import request from 'supertest';
import { requireSameOrigin } from './requireSameOrigin.js';
import { errorHandler } from './errorHandler.js';

function buildApp() {
  const app = express();
  app.use(requireSameOrigin);
  app.all('/x', (_req, res) => {
    res.json({ data: 'ok' });
  });
  app.use(errorHandler);
  return app;
}

describe('requireSameOrigin', () => {
  it('allows mutations from CLIENT_ORIGIN', async () => {
    const res = await request(buildApp()).post('/x').set('Origin', 'http://localhost:5173');
    expect(res.status).toBe(200);
  });

  it('blocks mutations from another origin', async () => {
    const res = await request(buildApp()).post('/x').set('Origin', 'https://evil.example');
    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('CROSS_SITE_REQUEST');
  });

  it('blocks cross-site requests that omit Origin but send Sec-Fetch-Site', async () => {
    const res = await request(buildApp()).delete('/x').set('Sec-Fetch-Site', 'cross-site');
    expect(res.status).toBe(403);
  });

  it('allows safe methods from anywhere and requests without browser headers', async () => {
    expect((await request(buildApp()).get('/x').set('Origin', 'https://evil.example')).status).toBe(200);
    expect((await request(buildApp()).post('/x')).status).toBe(200);
  });
});
