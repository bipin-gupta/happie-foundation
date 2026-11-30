import { afterEach, describe, expect, it, vi } from 'vitest';
import express from 'express';
import request from 'supertest';
import { createApp } from './app.js';

describe('404 handler', () => {
  it('returns 404 NOT_FOUND for an unknown API route', async () => {
    const res = await request(createApp()).get('/api/v1/does-not-exist');

    expect(res.status).toBe(404);
    expect(res.body).toEqual({
      error: { code: 'NOT_FOUND', message: 'Route not found: GET /api/v1/does-not-exist' },
    });
  });

  it('returns 404 for routes outside /api/v1', async () => {
    const res = await request(createApp()).post('/random');

    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('NOT_FOUND');
  });
});

describe('error handler', () => {
  it('returns 400 INVALID_JSON for a malformed JSON body', async () => {
    const res = await request(createApp())
      .post('/api/v1/health')
      .set('Content-Type', 'application/json')
      .send('{"broken":');

    expect(res.status).toBe(400);
    expect(res.body).toEqual({
      error: { code: 'INVALID_JSON', message: 'Request body is not valid JSON' },
    });
  });

  it('returns 413 PAYLOAD_TOO_LARGE when the body exceeds 100kb', async () => {
    const res = await request(createApp())
      .post('/api/v1/health')
      .send({ blob: 'x'.repeat(110 * 1024) });

    expect(res.status).toBe(413);
    expect(res.body.error.code).toBe('PAYLOAD_TOO_LARGE');
  });
});

describe('error handler: database errors', () => {
  async function appThrowing(error: unknown) {
    const { errorHandler } = await import('./middleware/errorHandler.js');
    const app = express();
    app.get('/x', () => {
      throw error;
    });
    app.use(errorHandler);
    return app;
  }

  it('never attaches a stack to an expected AppError, even a 5xx', async () => {
    const { AppError } = await import('./utils/AppError.js');
    const res = await request(await appThrowing(new AppError(503, 'UPLOADS_NOT_CONFIGURED', 'Not configured'))).get('/x');
    expect(res.status).toBe(503);
    expect(res.body).toEqual({ error: { code: 'UPLOADS_NOT_CONFIGURED', message: 'Not configured' } });
  });

  it('maps a duplicate key error to 409 CONFLICT', async () => {
    const res = await request(await appThrowing(Object.assign(new Error('E11000'), { code: 11000 }))).get('/x');
    expect(res.status).toBe(409);
    expect(res.body.error).toEqual({ code: 'CONFLICT', message: 'A record with this value already exists' });
  });
});

describe('error handler in production', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.resetModules();
    vi.restoreAllMocks();
  });

  async function appThatThrows(env: 'production' | 'development') {
    vi.stubEnv('NODE_ENV', env);
    vi.resetModules(); // reload config with the stubbed NODE_ENV
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const { errorHandler } = await import('./middleware/errorHandler.js');

    const app = express();
    app.get('/boom', () => {
      throw new Error('secret internal detail');
    });
    app.use(errorHandler);
    return app;
  }

  it('hides the message and stack trace in production', async () => {
    const res = await request(await appThatThrows('production')).get('/boom');

    expect(res.status).toBe(500);
    expect(res.body).toEqual({
      error: { code: 'INTERNAL_ERROR', message: 'Something went wrong' },
    });
  });

  it('includes the message and stack outside production', async () => {
    const res = await request(await appThatThrows('development')).get('/boom');

    expect(res.status).toBe(500);
    expect(res.body.error.message).toBe('secret internal detail');
    expect(res.body.error.stack).toEqual(expect.any(String));
  });
});

describe('security basics', () => {
  it('sets helmet headers and hides x-powered-by', async () => {
    const res = await request(createApp()).get('/api/v1/health');

    expect(res.headers['x-content-type-options']).toBe('nosniff');
    expect(res.headers['x-powered-by']).toBeUndefined();
  });

  it('allows CORS only for CLIENT_ORIGIN', async () => {
    const allowed = await request(createApp())
      .get('/api/v1/health')
      .set('Origin', 'http://localhost:5173');
    const blocked = await request(createApp())
      .get('/api/v1/health')
      .set('Origin', 'https://evil.example');

    expect(allowed.headers['access-control-allow-origin']).toBe('http://localhost:5173');
    expect(blocked.headers['access-control-allow-origin']).toBeUndefined();
  });
});

describe('trust proxy', () => {
  it('defaults to TRUST_PROXY from config (unset → false)', () => {
    expect(createApp().get('trust proxy')).toBe(false);
  });

  it('can be overridden', () => {
    expect(createApp({ trustProxy: 2 }).get('trust proxy')).toBe(2);
  });
});
