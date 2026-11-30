import { afterEach, describe, expect, it, vi } from 'vitest';
import request from 'supertest';
import mongoose from 'mongoose';
import { createApp } from '../../app.js';

describe('GET /api/v1/health', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('returns 200 with status ok and db disconnected when there is no connection', async () => {
    const res = await request(createApp()).get('/api/v1/health');

    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toMatch(/application\/json/);
    expect(res.body).toEqual({
      data: { status: 'ok', db: 'disconnected', uptime: expect.any(Number) },
    });
  });

  it('reports db connected when mongoose is connected', async () => {
    vi.spyOn(mongoose.connection, 'readyState', 'get').mockReturnValue(
      mongoose.ConnectionStates.connected,
    );

    const res = await request(createApp()).get('/api/v1/health');

    expect(res.status).toBe(200);
    expect(res.body.data.db).toBe('connected');
  });

  it('is not cached', async () => {
    const res = await request(createApp()).get('/api/v1/health');
    expect(res.headers['cache-control']).toBe('no-store');
  });
});
