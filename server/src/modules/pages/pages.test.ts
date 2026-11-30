import { describe, expect, it } from 'vitest';
import request from 'supertest';
import { createApp } from '../../app.js';
import { useTestDb } from '../../test/db.js';
import { PageModel } from './pages.model.js';

useTestDb();

const app = createApp();

describe('GET /api/v1/pages/:key', () => {
  it('returns a published page with localised sections', async () => {
    await PageModel.create({
      key: 'about',
      status: 'published',
      sections: [
        { key: 'story', heading: { en: 'Our story', hi: 'हमारी कहानी' }, body: { en: 'Body' } },
      ],
    });

    const res = await request(app).get('/api/v1/pages/about?lang=hi');

    expect(res.status).toBe(200);
    expect(res.body.data).toEqual({
      key: 'about',
      sections: [{ key: 'story', heading: 'हमारी कहानी', body: 'Body' }],
      updatedAt: expect.any(String),
    });
  });

  it('returns 404 for a draft page', async () => {
    await PageModel.create({ key: 'privacy', status: 'draft' });
    const res = await request(app).get('/api/v1/pages/privacy');
    expect(res.status).toBe(404);
  });

  it('returns 404 for an unknown key', async () => {
    const res = await request(app).get('/api/v1/pages/careers');
    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('NOT_FOUND');
  });

  it('allows only one document per key', async () => {
    await PageModel.create({ key: 'home' });
    await expect(PageModel.create({ key: 'home' })).rejects.toThrow(/duplicate key/);
  });
});
