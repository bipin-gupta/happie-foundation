import { describe, expect, it } from 'vitest';
import request from 'supertest';
import { createApp } from '../app.js';
import { useTestDb } from '../test/db.js';
import { SeedRefusedError, seedContent } from './seed-content.js';
import { FaqModel } from '../modules/faqs/faqs.model.js';

useTestDb();

describe('seedContent', () => {
  it('refuses to run in production', async () => {
    await expect(seedContent({ isProduction: true })).rejects.toThrow(SeedRefusedError);
    expect(await FaqModel.countDocuments()).toBe(0);
  });

  it('refuses when content exists, unless reset is passed', async () => {
    await seedContent();
    await expect(seedContent()).rejects.toThrow(/--reset/);
    await expect(seedContent({ reset: true })).resolves.toMatchObject({ settings: 1 });
  });

  it('inserts placeholder content that every public endpoint can serve', async () => {
    const summary = await seedContent();
    expect(summary).toEqual({ events: 7, gallery: 5, pages: 3, faqs: 4, settings: 1 });

    const app = createApp();
    const upcoming = await request(app).get('/api/v1/events?status=upcoming');
    const past = await request(app).get('/api/v1/events?status=past');
    expect(upcoming.body.data.total).toBe(3);
    expect(past.body.data.total).toBe(3);

    const slug = upcoming.body.data.items[0].slug as string;
    expect((await request(app).get(`/api/v1/events/${slug}`)).status).toBe(200);
    expect((await request(app).get('/api/v1/events/placeholder-draft-event')).status).toBe(404);

    expect((await request(app).get('/api/v1/gallery')).body.data).toHaveLength(4);
    expect((await request(app).get('/api/v1/faqs')).body.data).toHaveLength(3);
    for (const key of ['home', 'about', 'privacy']) {
      expect((await request(app).get(`/api/v1/pages/${key}`)).status).toBe(200);
    }
    const settings = await request(app).get('/api/v1/settings/public');
    expect(settings.body.data.upiId).toBe('[FOUNDATION_UPI_ID]');
  });

  it('labels all seeded text as placeholder', async () => {
    await seedContent();
    const app = createApp();
    const [events, faqs] = await Promise.all([
      request(app).get('/api/v1/events'),
      request(app).get('/api/v1/faqs'),
    ]);
    for (const e of events.body.data.items) expect(e.title).toMatch(/^Placeholder/);
    for (const f of faqs.body.data) expect(f.question).toMatch(/^Placeholder/);
  });
});
