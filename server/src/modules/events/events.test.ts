import { describe, expect, it } from 'vitest';
import request from 'supertest';
import { createApp } from '../../app.js';
import { useTestDb } from '../../test/db.js';
import { EventModel } from './events.model.js';

useTestDb();

const DAY = 24 * 60 * 60 * 1000;
const at = (days: number) => new Date(Date.now() + days * DAY);

function makeEvent(title: string, overrides: Record<string, unknown> = {}) {
  return EventModel.create({
    title: { en: title },
    description: { en: `${title} description` },
    startsAt: at(5),
    status: 'published',
    coverImage: { url: 'https://img.example/cover.jpg', publicId: 'secret/cover' },
    ...overrides,
  });
}

describe('event slugs', () => {
  it('generates a URL-safe slug from the English title', async () => {
    const event = await makeEvent('Annual Day: 2026 Édition!');
    expect(event.slug).toBe('annual-day-2026-edition');
  });

  it('makes duplicate slugs unique', async () => {
    const a = await makeEvent('Annual Day');
    const b = await makeEvent('Annual Day');
    const c = await makeEvent('Annual Day');
    expect([a.slug, b.slug, c.slug]).toEqual(['annual-day', 'annual-day-2', 'annual-day-3']);
  });

  it('does not change the slug when the title changes', async () => {
    const event = await makeEvent('Original Title');
    event.title.en = 'New Title';
    await event.save();
    expect(event.slug).toBe('original-title');
  });

  it('enforces slug uniqueness at the database level', async () => {
    await makeEvent('One', { slug: 'same' });
    await expect(makeEvent('Two', { slug: 'same' })).rejects.toThrow(/duplicate key/);
  });

  it('rejects endsAt before startsAt', async () => {
    await expect(makeEvent('Bad', { startsAt: at(5), endsAt: at(4) })).rejects.toThrow(/endsAt/);
  });
});

describe('GET /api/v1/events', () => {
  const app = createApp();

  async function seedTimeline() {
    await makeEvent('Far Future', { startsAt: at(30) });
    await makeEvent('Soon', { startsAt: at(2) });
    await makeEvent('In Progress', { startsAt: at(-1), endsAt: at(1) });
    await makeEvent('Recent Past', { startsAt: at(-3), endsAt: at(-2.9) });
    await makeEvent('Old Past', { startsAt: at(-60) });
    await makeEvent('Draft Future', { startsAt: at(3), status: 'draft' });
    await makeEvent('Draft Past', { startsAt: at(-3), status: 'draft' });
  }

  it('lists upcoming events soonest first, including ones in progress (default)', async () => {
    await seedTimeline();
    const res = await request(app).get('/api/v1/events');

    expect(res.status).toBe(200);
    expect(res.body.data.items.map((e: { title: string }) => e.title)).toEqual([
      'In Progress',
      'Soon',
      'Far Future',
    ]);
  });

  it('lists past events newest first', async () => {
    await seedTimeline();
    const res = await request(app).get('/api/v1/events?status=past');

    expect(res.body.data.items.map((e: { title: string }) => e.title)).toEqual([
      'Recent Past',
      'Old Past',
    ]);
  });

  it('never returns draft events', async () => {
    await seedTimeline();
    const [upcoming, past] = await Promise.all([
      request(app).get('/api/v1/events?status=upcoming'),
      request(app).get('/api/v1/events?status=past'),
    ]);
    const titles = [...upcoming.body.data.items, ...past.body.data.items].map(
      (e: { title: string }) => e.title,
    );
    expect(titles.some((t) => t.startsWith('Draft'))).toBe(false);
  });

  it('paginates with totals', async () => {
    for (let i = 1; i <= 5; i++) await makeEvent(`Event ${i}`, { startsAt: at(i) });

    const res = await request(app).get('/api/v1/events?page=2&limit=2');

    expect(res.body.data).toMatchObject({ page: 2, limit: 2, total: 5, totalPages: 3 });
    expect(res.body.data.items.map((e: { title: string }) => e.title)).toEqual(['Event 3', 'Event 4']);
  });

  it('returns an empty page past the end', async () => {
    await makeEvent('Only');
    const res = await request(app).get('/api/v1/events?page=9');
    expect(res.body.data).toMatchObject({ items: [], total: 1, totalPages: 1, page: 9 });
  });

  it('defaults to page 1, limit 10 and clamps limit to 50', async () => {
    const defaults = await request(app).get('/api/v1/events');
    expect(defaults.body.data).toMatchObject({ page: 1, limit: 10 });

    const clamped = await request(app).get('/api/v1/events?limit=500');
    expect(clamped.body.data.limit).toBe(50);
  });

  it('rejects invalid query params with 400', async () => {
    for (const query of ['status=soon', 'page=0', 'limit=abc', 'lang=fr']) {
      const res = await request(app).get(`/api/v1/events?${query}`);
      expect(res.status, query).toBe(400);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    }
  });

  it('returns the public shape without internal fields', async () => {
    await makeEvent('Shape', { endsAt: at(6), location: { en: 'Hall' } });
    const res = await request(app).get('/api/v1/events');
    const [event] = res.body.data.items;

    expect(Object.keys(event).sort()).toEqual(
      ['coverImage', 'description', 'endsAt', 'id', 'location', 'slug', 'startsAt', 'title'].sort(),
    );
    expect(event.coverImage).toEqual({ url: 'https://img.example/cover.jpg' });
    expect(JSON.stringify(res.body)).not.toContain('secret/cover');
  });
});

describe('GET /api/v1/events/:slug', () => {
  const app = createApp();

  it('returns a published event with its gallery', async () => {
    await makeEvent('Detail', {
      gallery: [{ url: 'https://img.example/1.jpg', publicId: 'secret/1' }],
    });
    const res = await request(app).get('/api/v1/events/detail');

    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({ slug: 'detail', title: 'Detail' });
    expect(res.body.data.gallery).toEqual([{ url: 'https://img.example/1.jpg' }]);
  });

  it('returns 404 for a draft event', async () => {
    await makeEvent('Hidden', { status: 'draft' });
    const res = await request(app).get('/api/v1/events/hidden');
    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('NOT_FOUND');
  });

  it('returns 404 for an unknown slug', async () => {
    const res = await request(app).get('/api/v1/events/nope');
    expect(res.status).toBe(404);
  });

  it('returns the requested language with English fallback', async () => {
    await makeEvent('Lang Test', {
      title: { en: 'Lang Test', hi: 'भाषा परीक्षण' },
      description: { en: 'English only' },
    });

    const hi = await request(app).get('/api/v1/events/lang-test?lang=hi');
    expect(hi.body.data.title).toBe('भाषा परीक्षण');
    expect(hi.body.data.description).toBe('English only');

    const mr = await request(app).get('/api/v1/events/lang-test?lang=mr');
    expect(mr.body.data.title).toBe('Lang Test');
  });
});
