import { describe, expect, it } from 'vitest';
import express from 'express';
import request from 'supertest';
import { z } from 'zod';
import { validate } from './validate.js';
import { errorHandler } from './errorHandler.js';

/**
 * Example usage of validate(), on a test-only router so the real API
 * doesn't ship a dummy endpoint.
 */
function buildExampleApp() {
  const app = express();
  app.use(express.json());

  const router = express.Router();
  router.post(
    '/items/:id',
    validate({
      params: z.object({ id: z.string().regex(/^[a-f0-9]{24}$/, 'must be a valid id') }),
      query: z.object({ page: z.coerce.number().int().min(1).default(1) }),
      body: z.object({
        name: z.string().trim().min(1, 'is required'),
        email: z.email(),
      }),
    }),
    (req, res) => {
      res.json({ data: { params: req.params, query: req.query, body: req.body } });
    },
  );

  app.use('/example', router);
  app.use(errorHandler);
  return app;
}

const VALID_ID = '64b7f0c2a1b2c3d4e5f60718';

describe('validate middleware', () => {
  it('passes valid input through, coerced and with unknown keys stripped', async () => {
    const res = await request(buildExampleApp())
      .post(`/example/items/${VALID_ID}?page=3`)
      .send({ name: '  Asha  ', email: 'asha@example.com', isAdmin: true });

    expect(res.status).toBe(200);
    expect(res.body.data).toEqual({
      params: { id: VALID_ID },
      query: { page: 3 },
      body: { name: 'Asha', email: 'asha@example.com' },
    });
  });

  it('applies defaults', async () => {
    const res = await request(buildExampleApp())
      .post(`/example/items/${VALID_ID}`)
      .send({ name: 'Asha', email: 'asha@example.com' });

    expect(res.status).toBe(200);
    expect(res.body.data.query).toEqual({ page: 1 });
  });

  it('rejects a bad body with 400 VALIDATION_ERROR', async () => {
    const res = await request(buildExampleApp())
      .post(`/example/items/${VALID_ID}`)
      .send({ name: '', email: 'not-an-email' });

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
    expect(res.body.error.message).toBe('Request validation failed');
    expect(res.body.error.details).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ location: 'body', path: 'name' }),
        expect.objectContaining({ location: 'body', path: 'email' }),
      ]),
    );
  });

  it('rejects a missing body', async () => {
    const res = await request(buildExampleApp()).post(`/example/items/${VALID_ID}`);

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('rejects bad query params', async () => {
    const res = await request(buildExampleApp())
      .post(`/example/items/${VALID_ID}?page=zero`)
      .send({ name: 'Asha', email: 'asha@example.com' });

    expect(res.status).toBe(400);
    expect(res.body.error.details).toEqual([
      expect.objectContaining({ location: 'query', path: 'page' }),
    ]);
  });

  it('rejects bad route params', async () => {
    const res = await request(buildExampleApp())
      .post('/example/items/not-an-id')
      .send({ name: 'Asha', email: 'asha@example.com' });

    expect(res.status).toBe(400);
    expect(res.body.error.details).toEqual([
      { location: 'params', path: 'id', message: 'must be a valid id' },
    ]);
  });

  it('reports issues from several locations at once', async () => {
    const res = await request(buildExampleApp()).post('/example/items/bad?page=-1').send({});

    const locations = new Set(
      (res.body.error.details as { location: string }[]).map((d) => d.location),
    );
    expect(locations).toEqual(new Set(['params', 'query', 'body']));
  });
});
