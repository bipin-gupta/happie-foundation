import { afterEach, describe, expect, it, vi } from 'vitest';
import request from 'supertest';
import { v2 } from 'cloudinary';
import { createApp } from '../../app.js';
import { useTestDb } from '../../test/db.js';
import { auditLogs, signedInAgent } from '../../test/admin.js';
import { JPEG_BYTES, NOT_AN_IMAGE, PNG_BYTES } from '../../test/fixtures.js';
import { MAX_IMAGE_BYTES } from '../../integrations/cloudinary.js';
import { EventModel } from './events.model.js';
import { GalleryItemModel } from '../gallery/gallery.model.js';

vi.mock('cloudinary', () => import('../../test/cloudinaryMock.js'));
useTestDb();
afterEach(() => vi.clearAllMocks());

const future = (days: number) => new Date(Date.now() + days * 86_400_000).toISOString();

const validEvent = () => ({
  title: { en: 'Tree Planting', hi: 'वृक्षारोपण' },
  description: { en: 'Join us.' },
  startsAt: future(3),
  endsAt: future(3.2),
  location: { en: 'Community park' },
});

async function createEvent(agent: Awaited<ReturnType<typeof signedInAgent>>, body: object = validEvent()) {
  const res = await agent.post('/api/v1/admin/events').send(body);
  expect(res.status).toBe(201);
  return res.body.data as { id: string; slug: string };
}

describe('admin events CRUD', () => {
  it('creates a draft event with all languages and audits it', async () => {
    const agent = await signedInAgent();
    const res = await agent.post('/api/v1/admin/events').send(validEvent());

    expect(res.status).toBe(201);
    expect(res.body.data).toMatchObject({
      slug: 'tree-planting',
      status: 'draft',
      title: { en: 'Tree Planting', hi: 'वृक्षारोपण', mr: '' },
      coverImage: null,
      gallery: [],
    });
    const [log] = await auditLogs('event.create');
    expect(log).toMatchObject({ resource: 'event', resourceId: res.body.data.id });
    expect(log?.adminId).not.toBeNull();
  });

  it.each([
    [{ ...validEvent(), title: { en: '' } }, 'title.en'],
    [{ ...validEvent(), startsAt: 'next tuesday' }, 'startsAt'],
    [{ ...validEvent(), endsAt: future(1) }, 'endsAt'],
    [{ ...validEvent(), status: 'archived' }, 'status'],
    [{ description: { en: 'x' }, startsAt: future(1) }, 'title'],
  ])('rejects invalid input (%#: %s)', async (body, path) => {
    const agent = await signedInAgent();
    const res = await agent.post('/api/v1/admin/events').send(body);
    expect(res.status).toBe(400);
    expect(res.body.error.details.map((d: { path: string }) => d.path)).toContain(path);
    expect(await auditLogs('event.create')).toHaveLength(0);
  });

  it('lists events of every status, filterable', async () => {
    const agent = await signedInAgent();
    const a = await createEvent(agent);
    await createEvent(agent, { ...validEvent(), title: { en: 'Second' }, status: 'published' });

    const all = await agent.get('/api/v1/admin/events');
    expect(all.body.data.total).toBe(2);
    const drafts = await agent.get('/api/v1/admin/events?status=draft');
    expect(drafts.body.data.items.map((e: { id: string }) => e.id)).toEqual([a.id]);
  });

  it('updates fields, keeps the slug, and audits changed field names', async () => {
    const agent = await signedInAgent();
    const event = await createEvent(agent);

    const res = await agent.patch(`/api/v1/admin/events/${event.id}`).send({ title: { en: 'Renamed' } });
    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({ slug: 'tree-planting', title: { en: 'Renamed' } });

    const [log] = await auditLogs('event.update');
    expect(log?.metadata.fields).toEqual(['title']);
  });

  it('rejects an update that puts endsAt before the stored startsAt', async () => {
    const agent = await signedInAgent();
    const event = await createEvent(agent);
    // Only endsAt is sent, so Zod can't compare; the model check catches it.
    const res = await agent.patch(`/api/v1/admin/events/${event.id}`).send({ endsAt: future(1) });
    expect(res.status).toBe(400);
    expect(res.body.error).toMatchObject({
      code: 'VALIDATION_ERROR',
      details: [expect.objectContaining({ path: 'endsAt' })],
    });
    expect(await auditLogs('event.update')).toHaveLength(0);
  });

  it('rejects unknown fields such as slug', async () => {
    const agent = await signedInAgent();
    const event = await createEvent(agent);
    const res = await agent.patch(`/api/v1/admin/events/${event.id}`).send({ slug: 'hijack' });
    expect(res.status).toBe(400);
  });

  it('returns 404 for an unknown id and 400 for a malformed id', async () => {
    const agent = await signedInAgent();
    expect((await agent.get('/api/v1/admin/events/64b7f0c2a1b2c3d4e5f60718')).status).toBe(404);
    expect((await agent.get('/api/v1/admin/events/nope')).status).toBe(400);
  });
});

describe('publish / unpublish', () => {
  it('makes the event appear on the public API immediately', async () => {
    const agent = await signedInAgent();
    const event = await createEvent(agent);
    const app = createApp();

    expect((await request(app).get(`/api/v1/events/${event.slug}`)).status).toBe(404);

    const res = await agent.patch(`/api/v1/admin/events/${event.id}/status`).send({ status: 'published' });
    expect(res.body.data.status).toBe('published');
    expect((await request(app).get(`/api/v1/events/${event.slug}`)).status).toBe(200);
    expect((await request(app).get('/api/v1/events')).body.data.total).toBe(1);

    await agent.patch(`/api/v1/admin/events/${event.id}/status`).send({ status: 'draft' });
    expect((await request(app).get(`/api/v1/events/${event.slug}`)).status).toBe(404);

    expect((await auditLogs('event.status')).map((l) => l.metadata.status)).toEqual(['published', 'draft']);
  });
});

describe('cover image', () => {
  it('uploads a cover, and replacing it deletes the old asset', async () => {
    const agent = await signedInAgent();
    const event = await createEvent(agent);

    const first = await agent
      .put(`/api/v1/admin/events/${event.id}/cover`)
      .attach('image', PNG_BYTES, { filename: 'cover.png', contentType: 'image/png' });
    expect(first.status).toBe(200);
    const firstId = first.body.data.coverImage.publicId as string;
    expect(firstId).toMatch(/^happie\/events\//);

    const second = await agent
      .put(`/api/v1/admin/events/${event.id}/cover`)
      .attach('image', JPEG_BYTES, { filename: 'cover2.jpg', contentType: 'image/jpeg' });
    expect(second.body.data.coverImage.publicId).not.toBe(firstId);
    expect(v2.uploader.destroy).toHaveBeenCalledWith(firstId, expect.anything());
    expect(await auditLogs('event.cover.upload')).toHaveLength(2);
  });

  it('rejects a spoofed file type (non-image bytes labelled image/png)', async () => {
    const agent = await signedInAgent();
    const event = await createEvent(agent);
    const res = await agent
      .put(`/api/v1/admin/events/${event.id}/cover`)
      .attach('image', NOT_AN_IMAGE, { filename: 'evil.png', contentType: 'image/png' });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('INVALID_FILE_TYPE');
    expect(v2.uploader.upload_stream).not.toHaveBeenCalled();
  });

  it('rejects disallowed declared types and files over 5 MB', async () => {
    const agent = await signedInAgent();
    const event = await createEvent(agent);

    const gif = await agent
      .put(`/api/v1/admin/events/${event.id}/cover`)
      .attach('image', Buffer.from('GIF89a'), { filename: 'a.gif', contentType: 'image/gif' });
    expect(gif.status).toBe(400);

    const big = await agent
      .put(`/api/v1/admin/events/${event.id}/cover`)
      .attach('image', Buffer.concat([PNG_BYTES, Buffer.alloc(MAX_IMAGE_BYTES)]), {
        filename: 'big.png',
        contentType: 'image/png',
      });
    expect(big.status).toBe(413);
    expect(big.body.error.code).toBe('FILE_TOO_LARGE');
  });

  it('requires a file', async () => {
    const agent = await signedInAgent();
    const event = await createEvent(agent);
    const res = await agent.put(`/api/v1/admin/events/${event.id}/cover`).send({});
    expect(res.body.error.code).toBe('FILE_REQUIRED');
  });

  it('removes the cover and deletes the asset', async () => {
    const agent = await signedInAgent();
    const event = await createEvent(agent);
    const up = await agent
      .put(`/api/v1/admin/events/${event.id}/cover`)
      .attach('image', PNG_BYTES, { filename: 'c.png', contentType: 'image/png' });

    const res = await agent.delete(`/api/v1/admin/events/${event.id}/cover`);
    expect(res.body.data.coverImage).toBeNull();
    expect(v2.uploader.destroy).toHaveBeenCalledWith(up.body.data.coverImage.publicId, expect.anything());
    expect(await auditLogs('event.cover.remove')).toHaveLength(1);
  });
});

describe('event gallery images', () => {
  it('adds images up to 10, then refuses without uploading', async () => {
    const agent = await signedInAgent();
    const event = await createEvent(agent);

    for (let i = 0; i < 10; i++) {
      const res = await agent
        .post(`/api/v1/admin/events/${event.id}/gallery`)
        .attach('image', PNG_BYTES, { filename: `p${i}.png`, contentType: 'image/png' });
      expect(res.status).toBe(201);
    }
    vi.mocked(v2.uploader.upload_stream).mockClear();

    const res = await agent
      .post(`/api/v1/admin/events/${event.id}/gallery`)
      .attach('image', PNG_BYTES, { filename: 'p11.png', contentType: 'image/png' });
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('GALLERY_FULL');
    expect(v2.uploader.upload_stream).not.toHaveBeenCalled();
    expect((await EventModel.findById(event.id))?.gallery).toHaveLength(10);
  });

  it('removes one image by (URL-encoded) publicId and deletes the asset', async () => {
    const agent = await signedInAgent();
    const event = await createEvent(agent);
    const added = await agent
      .post(`/api/v1/admin/events/${event.id}/gallery`)
      .attach('image', PNG_BYTES, { filename: 'p.png', contentType: 'image/png' });
    const publicId = added.body.data.gallery[0].publicId as string;

    const res = await agent.delete(`/api/v1/admin/events/${event.id}/gallery/${encodeURIComponent(publicId)}`);
    expect(res.status).toBe(200);
    expect(res.body.data.gallery).toEqual([]);
    expect(v2.uploader.destroy).toHaveBeenCalledWith(publicId, expect.anything());
    expect(await auditLogs('event.gallery.remove')).toHaveLength(1);
  });

  it('returns 404 for an image that is not on the event', async () => {
    const agent = await signedInAgent();
    const event = await createEvent(agent);
    const res = await agent.delete(`/api/v1/admin/events/${event.id}/gallery/${encodeURIComponent('happie/events/nope')}`);
    expect(res.status).toBe(404);
  });
});

describe('delete event', () => {
  it('deletes the event and all its Cloudinary assets, and unlinks gallery photos', async () => {
    const agent = await signedInAgent();
    const event = await createEvent(agent);
    const cover = await agent
      .put(`/api/v1/admin/events/${event.id}/cover`)
      .attach('image', PNG_BYTES, { filename: 'c.png', contentType: 'image/png' });
    const withPhoto = await agent
      .post(`/api/v1/admin/events/${event.id}/gallery`)
      .attach('image', PNG_BYTES, { filename: 'g.png', contentType: 'image/png' });
    const photo = await GalleryItemModel.create({
      title: { en: 'Linked' },
      image: { url: 'https://x/l.jpg', publicId: 'happie/gallery/l' },
      eventId: event.id,
    });

    const res = await agent.delete(`/api/v1/admin/events/${event.id}`);
    expect(res.status).toBe(204);
    expect(await EventModel.findById(event.id)).toBeNull();

    const destroyed = vi.mocked(v2.uploader.destroy).mock.calls.map(([id]) => id);
    expect(destroyed).toEqual(
      expect.arrayContaining([cover.body.data.coverImage.publicId, withPhoto.body.data.gallery[0].publicId]),
    );
    expect((await GalleryItemModel.findById(photo._id))?.eventId).toBeNull();

    const [log] = await auditLogs('event.delete');
    expect(log?.metadata).toMatchObject({ slug: 'tree-planting', deletedAssets: 2, failedAssetDeletes: [], unlinkedGalleryItems: 1 });
  });

  it('still succeeds when Cloudinary deletion fails, and records it', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const agent = await signedInAgent();
    const event = await createEvent(agent);
    const cover = await agent
      .put(`/api/v1/admin/events/${event.id}/cover`)
      .attach('image', PNG_BYTES, { filename: 'c.png', contentType: 'image/png' });
    vi.mocked(v2.uploader.destroy).mockRejectedValueOnce(new Error('Cloudinary down'));

    const res = await agent.delete(`/api/v1/admin/events/${event.id}`);
    expect(res.status).toBe(204);
    const [log] = await auditLogs('event.delete');
    expect(log?.metadata.failedAssetDeletes).toEqual([cover.body.data.coverImage.publicId]);
  });
});
