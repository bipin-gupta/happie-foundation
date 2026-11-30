import { describe, expect, it, vi } from 'vitest';
import request from 'supertest';
import { createApp } from '../../app.js';
import { useTestDb } from '../../test/db.js';
import { auditLogs, signedInAgent } from '../../test/admin.js';

vi.mock('cloudinary', () => import('../../test/cloudinaryMock.js'));
useTestDb();

type Agent = Awaited<ReturnType<typeof signedInAgent>>;
const create = (agent: Agent, n: number, status = 'published') =>
  agent.post('/api/v1/admin/faqs').send({ question: { en: `Q${n}?` }, answer: { en: `A${n}` }, status });

describe('admin faqs', () => {
  it('creates FAQs appended in order, defaulting to draft', async () => {
    const agent = await signedInAgent();
    const res = await agent.post('/api/v1/admin/faqs').send({ question: { en: 'Q?' }, answer: { en: 'A' } });
    expect(res.status).toBe(201);
    expect(res.body.data).toMatchObject({ order: 0, status: 'draft', question: { en: 'Q?', hi: '', mr: '' } });
    expect((await create(agent, 2)).body.data.order).toBe(1);
    expect(await auditLogs('faq.create')).toHaveLength(2);
  });

  it('validates input', async () => {
    const agent = await signedInAgent();
    expect((await agent.post('/api/v1/admin/faqs').send({ question: { en: 'Q' } })).status).toBe(400);
    expect((await agent.post('/api/v1/admin/faqs').send({ question: { en: '' }, answer: { en: 'A' } })).status).toBe(400);
  });

  it('updates, reorders and deletes, with audit entries', async () => {
    const agent = await signedInAgent();
    const a = (await create(agent, 1)).body.data.id as string;
    const b = (await create(agent, 2)).body.data.id as string;

    const updated = await agent.patch(`/api/v1/admin/faqs/${a}`).send({ answer: { en: 'Better' } });
    expect(updated.body.data.answer.en).toBe('Better');

    const reordered = await agent.put('/api/v1/admin/faqs/order').send({ ids: [b, a] });
    expect(reordered.body.data.map((f: { id: string }) => f.id)).toEqual([b, a]);

    const pub = await request(createApp()).get('/api/v1/faqs');
    expect(pub.body.data.map((f: { question: string }) => f.question)).toEqual(['Q2?', 'Q1?']);

    expect((await agent.delete(`/api/v1/admin/faqs/${a}`)).status).toBe(204);
    expect((await agent.delete(`/api/v1/admin/faqs/${a}`)).status).toBe(404);

    expect((await auditLogs()).map((l) => l.action)).toEqual([
      'faq.create',
      'faq.create',
      'faq.update',
      'faq.reorder',
      'faq.delete',
    ]);
  });
});
