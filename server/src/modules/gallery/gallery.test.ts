import { describe, expect, it } from 'vitest';
import request from 'supertest';
import { Types } from 'mongoose';
import { createApp } from '../../app.js';
import { useTestDb } from '../../test/db.js';
import { GalleryItemModel } from './gallery.model.js';

useTestDb();

const app = createApp();
const eventId = new Types.ObjectId();

function makeItem(title: string, overrides: Record<string, unknown> = {}) {
  return GalleryItemModel.create({
    title: { en: title },
    image: { url: `https://img.example/${title}.jpg`, publicId: `secret/${title}` },
    ...overrides,
  });
}

describe('GET /api/v1/gallery', () => {
  it('returns published items ordered by displayOrder, never drafts', async () => {
    await makeItem('second', { displayOrder: 2 });
    await makeItem('first', { displayOrder: 1 });
    await makeItem('hidden', { displayOrder: 0, status: 'draft' });

    const res = await request(app).get('/api/v1/gallery');

    expect(res.status).toBe(200);
    expect(res.body.data.map((i: { title: string }) => i.title)).toEqual(['first', 'second']);
  });

  it('filters by category (case-insensitive)', async () => {
    await makeItem('a', { category: 'Events' });
    await makeItem('b', { category: 'general' });

    const res = await request(app).get('/api/v1/gallery?category=EVENTS');
    expect(res.body.data.map((i: { title: string }) => i.title)).toEqual(['a']);
    expect(res.body.data[0].category).toBe('events');
  });

  it('filters by eventId', async () => {
    await makeItem('linked', { eventId });
    await makeItem('unlinked');

    const res = await request(app).get(`/api/v1/gallery?eventId=${eventId.toString()}`);
    expect(res.body.data).toEqual([
      {
        id: expect.any(String),
        title: 'linked',
        image: { url: 'https://img.example/linked.jpg' },
        category: null,
        eventId: eventId.toString(),
      },
    ]);
  });

  it('rejects an invalid eventId', async () => {
    const res = await request(app).get('/api/v1/gallery?eventId=123');
    expect(res.status).toBe(400);
  });

  it('localises titles with English fallback and hides publicId', async () => {
    await makeItem('photo', { title: { en: 'Photo', mr: 'फोटो' } });

    const mr = await request(app).get('/api/v1/gallery?lang=mr');
    const hi = await request(app).get('/api/v1/gallery?lang=hi');
    expect(mr.body.data[0].title).toBe('फोटो');
    expect(hi.body.data[0].title).toBe('Photo');
    expect(JSON.stringify(mr.body)).not.toContain('secret/');
  });
});
