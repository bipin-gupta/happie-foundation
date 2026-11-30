import { afterEach, describe, expect, it, vi } from 'vitest';
import request from 'supertest';
import { v2 } from 'cloudinary';
import { createApp } from '../../app.js';
import { useTestDb } from '../../test/db.js';
import { auditLogs, signedInAgent } from '../../test/admin.js';
import { NOT_AN_IMAGE, PNG_BYTES } from '../../test/fixtures.js';
import { EventModel } from '../events/events.model.js';
import { GalleryItemModel } from './gallery.model.js';

vi.mock('cloudinary', () => import('../../test/cloudinaryMock.js'));
useTestDb();
afterEach(() => vi.clearAllMocks());

type Agent = Awaited<ReturnType<typeof signedInAgent>>;

function upload(agent: Agent, filename = 'beach-cleanup_2026.png', data?: object) {
  const req = agent.post('/api/v1/admin/gallery').attach('image', PNG_BYTES, { filename, contentType: 'image/png' });
  return data ? req.field('data', JSON.stringify(data)) : req;
}

describe('admin gallery', () => {
  it('uploads a photo, titles it from the file name, and appends it to the end', async () => {
    const agent = await signedInAgent();
    const first = await upload(agent);
    const second = await upload(agent, 'two.png');

    expect(first.status).toBe(201);
    expect(first.body.data).toMatchObject({
      title: { en: 'beach cleanup 2026', hi: '', mr: '' },
      status: 'published',
      displayOrder: 0,
      image: { publicId: expect.stringMatching(/^happie\/gallery\//) },
    });
    expect(second.body.data.displayOrder).toBe(1);
    expect(await auditLogs('gallery.create')).toHaveLength(2);
  });

  it('accepts metadata in the "data" field', async () => {
    const agent = await signedInAgent();
    const event = await EventModel.create({ title: { en: 'E' }, description: { en: 'd' }, startsAt: new Date() });
    const res = await upload(agent, 'x.png', {
      title: { en: 'Volunteers', mr: 'स्वयंसेवक' },
      category: 'Events',
      eventId: event._id.toString(),
      status: 'draft',
    });
    expect(res.body.data).toMatchObject({
      title: { en: 'Volunteers', mr: 'स्वयंसेवक' },
      category: 'events',
      eventId: event._id.toString(),
      status: 'draft',
    });
  });

  it('rejects bad metadata, unknown events and non-images before uploading', async () => {
    const agent = await signedInAgent();
    expect((await upload(agent, 'x.png', { eventId: '64b7f0c2a1b2c3d4e5f60718' })).status).toBe(400);
    expect((await upload(agent, 'x.png', { title: { en: '' } })).status).toBe(400);
    const bad = await agent
      .post('/api/v1/admin/gallery')
      .attach('image', NOT_AN_IMAGE, { filename: 'x.png', contentType: 'image/png' });
    expect(bad.body.error.code).toBe('INVALID_FILE_TYPE');
    expect(v2.uploader.upload_stream).not.toHaveBeenCalled();
    expect(await GalleryItemModel.countDocuments()).toBe(0);
  });

  it('updates title/category/status and audits changed fields', async () => {
    const agent = await signedInAgent();
    const item = (await upload(agent)).body.data as { id: string };
    const res = await agent.patch(`/api/v1/admin/gallery/${item.id}`).send({ title: { en: 'New' }, status: 'draft' });

    expect(res.body.data).toMatchObject({ title: { en: 'New' }, status: 'draft' });
    const [log] = await auditLogs('gallery.update');
    expect(log?.metadata.fields).toEqual(expect.arrayContaining(['title', 'status']));
    expect((await request(createApp()).get('/api/v1/gallery')).body.data).toEqual([]); // draft hidden publicly
  });

  it('deletes the item and its Cloudinary asset', async () => {
    const agent = await signedInAgent();
    const item = (await upload(agent)).body.data as { id: string; image: { publicId: string } };

    const res = await agent.delete(`/api/v1/admin/gallery/${item.id}`);
    expect(res.status).toBe(204);
    expect(v2.uploader.destroy).toHaveBeenCalledWith(item.image.publicId, expect.anything());
    expect(await GalleryItemModel.countDocuments()).toBe(0);
    expect(await auditLogs('gallery.delete')).toHaveLength(1);
  });

  it('reorders with the complete list of ids', async () => {
    const agent = await signedInAgent();
    const ids: string[] = [];
    for (const name of ['a.png', 'b.png', 'c.png']) ids.push((await upload(agent, name)).body.data.id);

    const res = await agent.put('/api/v1/admin/gallery/order').send({ ids: [ids[2], ids[0], ids[1]] });
    expect(res.status).toBe(200);
    expect(res.body.data.map((i: { title: { en: string } }) => i.title.en)).toEqual(['c', 'a', 'b']);
    expect(await auditLogs('gallery.reorder')).toHaveLength(1);
  });

  it('rejects a partial or duplicated order list', async () => {
    const agent = await signedInAgent();
    const a = (await upload(agent, 'a.png')).body.data.id as string;
    await upload(agent, 'b.png');

    expect((await agent.put('/api/v1/admin/gallery/order').send({ ids: [a] })).status).toBe(400);
    expect((await agent.put('/api/v1/admin/gallery/order').send({ ids: [a, a] })).status).toBe(400);
  });
});
