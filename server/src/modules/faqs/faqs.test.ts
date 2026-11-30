import { describe, expect, it } from 'vitest';
import request from 'supertest';
import { createApp } from '../../app.js';
import { useTestDb } from '../../test/db.js';
import { FaqModel } from './faqs.model.js';

useTestDb();

const app = createApp();

describe('GET /api/v1/faqs', () => {
  it('returns published FAQs in order, never drafts', async () => {
    await FaqModel.create([
      { question: { en: 'Q2' }, answer: { en: 'A2' }, order: 2, status: 'published' },
      { question: { en: 'Q1' }, answer: { en: 'A1' }, order: 1, status: 'published' },
      { question: { en: 'Draft' }, answer: { en: 'X' }, order: 0, status: 'draft' },
    ]);

    const res = await request(app).get('/api/v1/faqs');

    expect(res.status).toBe(200);
    expect(res.body.data).toEqual([
      { id: expect.any(String), question: 'Q1', answer: 'A1' },
      { id: expect.any(String), question: 'Q2', answer: 'A2' },
    ]);
  });

  it('defaults new FAQs to draft', async () => {
    await FaqModel.create({ question: { en: 'Q' }, answer: { en: 'A' } });
    const res = await request(app).get('/api/v1/faqs');
    expect(res.body.data).toEqual([]);
  });

  it('returns the requested language with English fallback', async () => {
    await FaqModel.create({
      question: { en: 'Question', hi: 'प्रश्न' },
      answer: { en: 'Answer' },
      status: 'published',
    });

    const res = await request(app).get('/api/v1/faqs?lang=hi');
    expect(res.body.data[0]).toMatchObject({ question: 'प्रश्न', answer: 'Answer' });
  });
});
