import { describe, expect, it, vi } from 'vitest';
import request from 'supertest';
import { createApp } from '../../app.js';
import { useTestDb } from '../../test/db.js';
import { auditLogs, signedInAgent } from '../../test/admin.js';

vi.mock('cloudinary', () => import('../../test/cloudinaryMock.js'));
useTestDb();

const sections = [
  { key: 'mission', heading: { en: 'Our mission' }, body: { en: 'Para one.\n\nPara two.', hi: 'हिंदी' } },
  { key: 'story', heading: { en: 'Our story' }, body: { en: 'Text' } },
];

describe('admin pages', () => {
  it('lists the three pages, including ones not created yet', async () => {
    const agent = await signedInAgent();
    const res = await agent.get('/api/v1/admin/pages');
    expect(res.body.data.map((p: { key: string }) => p.key)).toEqual(['home', 'about', 'privacy']);
  });

  it('returns an empty draft for a page that does not exist yet', async () => {
    const agent = await signedInAgent();
    const res = await agent.get('/api/v1/admin/pages/about');
    expect(res.body.data).toEqual({ key: 'about', sections: [], status: 'draft', updatedAt: null });
  });

  it('saves sections and status, audits, and the public page reflects it', async () => {
    const agent = await signedInAgent();
    const res = await agent.put('/api/v1/admin/pages/about').send({ sections, status: 'published' });

    expect(res.status).toBe(200);
    expect(res.body.data.sections[0]).toEqual({
      key: 'mission',
      heading: { en: 'Our mission', hi: '', mr: '' },
      body: { en: 'Para one.\n\nPara two.', hi: 'हिंदी', mr: '' },
    });
    const [log] = await auditLogs('page.update');
    expect(log).toMatchObject({ resourceId: 'about', metadata: expect.objectContaining({ sections: 2, status: 'published' }) });

    const pub = await request(createApp()).get('/api/v1/pages/about?lang=hi');
    expect(pub.body.data.sections.map((s: { body: string }) => s.body)).toEqual(['हिंदी', 'Text']);
  });

  it.each<[object, string]>([
    [{ sections: [...sections, sections[0]], status: 'published' }, 'duplicate keys'],
    [{ sections: [{ ...sections[0], key: 'Bad Key!' }], status: 'published' }, 'bad key'],
    [{ sections: [{ ...sections[0], heading: { en: '' } }], status: 'published' }, 'empty heading'],
    [{ sections, status: 'live' }, 'bad status'],
  ])('rejects invalid input (%#: %s)', async (body, _label) => {
    const agent = await signedInAgent();
    const res = await agent.put('/api/v1/admin/pages/home').send(body);
    expect(res.status).toBe(400);
  });

  it('rejects unknown page keys', async () => {
    const agent = await signedInAgent();
    expect((await agent.get('/api/v1/admin/pages/careers')).status).toBe(400);
    expect((await agent.put('/api/v1/admin/pages/careers').send({ sections, status: 'draft' })).status).toBe(400);
  });
});
