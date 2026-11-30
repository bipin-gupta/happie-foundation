import { describe, expect, it, vi } from 'vitest';
import request from 'supertest';
import { createApp } from '../../app.js';
import { useTestDb } from '../../test/db.js';
import { EVIL_ORIGIN, signedInAgent } from '../../test/admin.js';
import { EventModel } from '../events/events.model.js';
import { GalleryItemModel } from '../gallery/gallery.model.js';

vi.mock('cloudinary', () => import('../../test/cloudinaryMock.js'));
useTestDb();

const ID = '64b7f0c2a1b2c3d4e5f60718';

/** Every admin endpoint. Each must require a session and block cross-site mutations. */
const ROUTES: Array<[method: 'get' | 'post' | 'put' | 'patch' | 'delete', path: string]> = [
  ['get', '/api/v1/admin/stats'],
  ['get', '/api/v1/admin/events'],
  ['get', `/api/v1/admin/events/${ID}`],
  ['post', '/api/v1/admin/events'],
  ['patch', `/api/v1/admin/events/${ID}`],
  ['patch', `/api/v1/admin/events/${ID}/status`],
  ['delete', `/api/v1/admin/events/${ID}`],
  ['put', `/api/v1/admin/events/${ID}/cover`],
  ['delete', `/api/v1/admin/events/${ID}/cover`],
  ['post', `/api/v1/admin/events/${ID}/gallery`],
  ['delete', `/api/v1/admin/events/${ID}/gallery/happie%2Fevents%2Fx`],
  ['get', '/api/v1/admin/gallery'],
  ['post', '/api/v1/admin/gallery'],
  ['put', '/api/v1/admin/gallery/order'],
  ['patch', `/api/v1/admin/gallery/${ID}`],
  ['delete', `/api/v1/admin/gallery/${ID}`],
  ['get', '/api/v1/admin/pages'],
  ['get', '/api/v1/admin/pages/home'],
  ['put', '/api/v1/admin/pages/home'],
  ['get', '/api/v1/admin/faqs'],
  ['post', '/api/v1/admin/faqs'],
  ['put', '/api/v1/admin/faqs/order'],
  ['patch', `/api/v1/admin/faqs/${ID}`],
  ['delete', `/api/v1/admin/faqs/${ID}`],
  ['get', '/api/v1/admin/settings'],
  ['put', '/api/v1/admin/settings'],
  ['put', '/api/v1/admin/settings/qr'],
  ['delete', '/api/v1/admin/settings/qr'],
];

describe('admin routes: authentication', () => {
  it.each(ROUTES)('%s %s returns 401 without a session', async (method, path) => {
    const res = await request(createApp())[method](path).send({});
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('UNAUTHENTICATED');
  });
});

describe('admin routes: CSRF', () => {
  const mutations = ROUTES.filter(([method]) => method !== 'get');

  it.each(mutations)('%s %s returns 403 from another origin, even when signed in', async (method, path) => {
    const agent = await signedInAgent();
    const res = await agent[method](path).set('Origin', EVIL_ORIGIN).send({});
    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('CROSS_SITE_REQUEST');
  });

  it('also protects login from cross-site posts', async () => {
    const res = await request(createApp())
      .post('/api/v1/auth/login')
      .set('Origin', EVIL_ORIGIN)
      .send({ email: 'a@example.org', password: 'x' });
    expect(res.status).toBe(403);
  });
});

describe('GET /api/v1/admin/stats', () => {
  it('returns content counts', async () => {
    const agent = await signedInAgent();
    const future = new Date(Date.now() + 86_400_000);
    await EventModel.create([
      { title: { en: 'A' }, description: { en: 'd' }, startsAt: future, status: 'published' },
      { title: { en: 'B' }, description: { en: 'd' }, startsAt: new Date('2020-01-01'), status: 'published' },
      { title: { en: 'C' }, description: { en: 'd' }, startsAt: future, status: 'draft' },
    ]);
    await GalleryItemModel.create({ title: { en: 'P' }, image: { url: 'https://x/p.jpg', publicId: 'p' } });

    const res = await agent.get('/api/v1/admin/stats');
    expect(res.status).toBe(200);
    expect(res.body.data).toEqual({
      events: { total: 3, published: 2, draft: 1, upcoming: 1 },
      gallery: { total: 1, published: 1 },
      faqs: { total: 0, published: 0 },
    });
  });
});
