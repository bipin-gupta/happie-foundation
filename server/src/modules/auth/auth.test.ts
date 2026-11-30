import { describe, expect, it } from 'vitest';
import request from 'supertest';
import mongoose from 'mongoose';
import { createApp } from '../../app.js';
import { useTestDb } from '../../test/db.js';
import { AdminModel } from './auth.model.js';
import { hashPassword } from './password.js';
import { findAdminForSession } from './auth.service.js';
import { AuditLogModel } from '../audit/audit.model.js';
import { SESSION_TTL_MS } from '../../config/session.js';
import { seedAdmin } from '../../scripts/seed-admin.js';

useTestDb();

const EMAIL = 'owner@example.org';
const PASSWORD = 'correct horse battery staple';

async function createAdmin(overrides: Record<string, unknown> = {}) {
  return AdminModel.create({
    email: EMAIL,
    passwordHash: await hashPassword(PASSWORD),
    ...overrides,
  });
}

function sessionCookie(res: request.Response): string | undefined {
  const cookies = res.headers['set-cookie'] as unknown as string[] | undefined;
  return cookies?.find((c) => c.startsWith('hf.sid='));
}

describe('POST /api/v1/auth/login', () => {
  it('logs in with valid credentials and sets a secure session cookie', async () => {
    const admin = await createAdmin();
    const res = await request(createApp())
      .post('/api/v1/auth/login')
      .send({ email: EMAIL, password: PASSWORD });

    expect(res.status).toBe(200);
    expect(res.body.data).toEqual({
      id: admin._id.toString(),
      email: EMAIL,
      role: 'super_admin',
      lastLogin: expect.any(String),
    });
    expect(JSON.stringify(res.body)).not.toMatch(/passwordHash|\$2[aby]\$/);

    const cookie = sessionCookie(res);
    expect(cookie).toBeDefined();
    expect(cookie).toMatch(/HttpOnly/i);
    expect(cookie).toMatch(/SameSite=Lax/i);
    const expires = Date.parse(/Expires=([^;]+)/i.exec(cookie!)![1]!);
    expect(Math.abs(expires - (Date.now() + 8 * 60 * 60 * 1000))).toBeLessThan(60_000); // 8 hours
    expect(cookie).not.toMatch(/Secure/i); // only in production

    const stored = await AdminModel.findById(admin._id).lean();
    expect(stored?.lastLogin).toBeInstanceOf(Date);
  });

  it('accepts the email case-insensitively', async () => {
    await createAdmin();
    const res = await request(createApp())
      .post('/api/v1/auth/login')
      .send({ email: '  Owner@Example.ORG ', password: PASSWORD });
    expect(res.status).toBe(200);
  });

  it('issues a new session id on every login (prevents session fixation)', async () => {
    await createAdmin();
    const agent = request.agent(createApp());
    const first = sessionCookie(await agent.post('/api/v1/auth/login').send({ email: EMAIL, password: PASSWORD }));
    const second = sessionCookie(await agent.post('/api/v1/auth/login').send({ email: EMAIL, password: PASSWORD }));
    expect(first?.split(';')[0]).not.toBe(second?.split(';')[0]);
  });

  it('gives the same 401 for wrong password, unknown email and disabled account', async () => {
    await createAdmin();
    await AdminModel.create({
      email: 'disabled@example.org',
      passwordHash: await hashPassword(PASSWORD),
      status: 'disabled',
    });
    const app = createApp();

    const responses = await Promise.all([
      request(app).post('/api/v1/auth/login').send({ email: EMAIL, password: 'wrong password!!' }),
      request(app).post('/api/v1/auth/login').send({ email: 'nobody@example.org', password: PASSWORD }),
      request(app).post('/api/v1/auth/login').send({ email: 'disabled@example.org', password: PASSWORD }),
    ]);

    for (const res of responses) {
      expect(res.status).toBe(401);
      expect(res.body).toEqual({
        error: { code: 'INVALID_CREDENTIALS', message: 'Email or password is incorrect' },
      });
      expect(sessionCookie(res)).toBeUndefined();
    }
  });

  it('audit-logs failures with an internal reason, and successes', async () => {
    await createAdmin();
    const app = createApp();
    await request(app).post('/api/v1/auth/login').send({ email: 'nobody@example.org', password: 'x' });
    await request(app).post('/api/v1/auth/login').send({ email: EMAIL, password: 'nope' });
    await request(app).post('/api/v1/auth/login').send({ email: EMAIL, password: PASSWORD });

    const logs = await AuditLogModel.find().sort({ timestamp: 1 }).lean();
    expect(logs.map((l) => [l.action, l.metadata.reason])).toEqual([
      ['auth.login.failure', 'unknown_email'],
      ['auth.login.failure', 'wrong_password'],
      ['auth.login.success', undefined],
    ]);
    expect(logs[0]?.adminId).toBeNull();
    expect(logs[0]?.metadata.email).toBe('nobody@example.org');
    expect(JSON.stringify(logs)).not.toContain(PASSWORD);
  });

  it('rejects a malformed body with 400', async () => {
    const res = await request(createApp()).post('/api/v1/auth/login').send({ email: 'not-an-email' });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });
});

describe('login rate limiting', () => {
  it('blocks the 6th failed attempt for the same IP + email, even with the right password', async () => {
    await createAdmin();
    const app = createApp();
    for (let i = 0; i < 5; i++) {
      const res = await request(app).post('/api/v1/auth/login').send({ email: EMAIL, password: `wrong-${i}` });
      expect(res.status).toBe(401);
    }

    const blocked = await request(app).post('/api/v1/auth/login').send({ email: EMAIL, password: PASSWORD });
    expect(blocked.status).toBe(429);
    expect(blocked.body.error.code).toBe('RATE_LIMITED');

    // A different email from the same IP is not blocked by the IP + email limit.
    const other = await request(app).post('/api/v1/auth/login').send({ email: 'x@example.org', password: 'y' });
    expect(other.status).toBe(401);
  });

  it('blocks an IP after 20 failed attempts across different emails', async () => {
    const app = createApp();
    for (let i = 0; i < 20; i++) {
      const res = await request(app).post('/api/v1/auth/login').send({ email: `user${i}@example.org`, password: 'x' });
      expect(res.status).toBe(401);
    }
    const blocked = await request(app).post('/api/v1/auth/login').send({ email: 'new@example.org', password: 'x' });
    expect(blocked.status).toBe(429);
  });

  it('keys on the forwarded client IP through the real app when TRUST_PROXY is set', async () => {
    await createAdmin();
    const app = createApp({ trustProxy: 1 });
    const fail = (ip: string) =>
      request(app).post('/api/v1/auth/login').set('X-Forwarded-For', ip).send({ email: EMAIL, password: 'nope' });

    for (let i = 0; i < 5; i++) expect((await fail('203.0.113.10')).status).toBe(401);
    expect((await fail('203.0.113.10')).status).toBe(429);
    expect((await fail('203.0.113.20')).status).toBe(401); // different client, own counter

    // The audit log records the real client IP, not the proxy's.
    const ips = (await AuditLogModel.find({ action: 'auth.login.failure' }).sort({ _id: 1 }).lean()).map(
      (log) => log.metadata.ip,
    );
    expect(ips).toEqual([...Array<string>(5).fill('203.0.113.10'), '203.0.113.20']);
  });

  it('does not count successful logins', async () => {
    await createAdmin();
    const app = createApp();
    for (let i = 0; i < 7; i++) {
      const res = await request(app).post('/api/v1/auth/login').send({ email: EMAIL, password: PASSWORD });
      expect(res.status).toBe(200);
    }
  });
});

describe('GET /api/v1/auth/me (protected)', () => {
  it('rejects requests without a session', async () => {
    const res = await request(createApp()).get('/api/v1/auth/me');
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('UNAUTHENTICATED');
  });

  it('rejects a forged cookie', async () => {
    const res = await request(createApp()).get('/api/v1/auth/me').set('Cookie', 'hf.sid=s%3Afake.signature');
    expect(res.status).toBe(401);
  });

  it('returns the current admin with a valid session', async () => {
    await createAdmin();
    const agent = request.agent(createApp());
    await agent.post('/api/v1/auth/login').send({ email: EMAIL, password: PASSWORD });

    const res = await agent.get('/api/v1/auth/me');
    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({ email: EMAIL, role: 'super_admin' });
  });

  it('survives a new app instance (session is stored in MongoDB, not memory)', async () => {
    await createAdmin();
    const login = await request(createApp()).post('/api/v1/auth/login').send({ email: EMAIL, password: PASSWORD });
    const cookie = sessionCookie(login)!.split(';')[0]!;

    const res = await request(createApp()).get('/api/v1/auth/me').set('Cookie', cookie);
    expect(res.status).toBe(200);
  });

  it('rejects the session once the admin is disabled', async () => {
    const admin = await createAdmin();
    const agent = request.agent(createApp());
    await agent.post('/api/v1/auth/login').send({ email: EMAIL, password: PASSWORD });

    await AdminModel.updateOne({ _id: admin._id }, { status: 'disabled' });
    expect((await agent.get('/api/v1/auth/me')).status).toBe(401);
  });

  it('rejects sessions created before a password reset', async () => {
    await createAdmin();
    const agent = request.agent(createApp());
    await agent.post('/api/v1/auth/login').send({ email: EMAIL, password: PASSWORD });
    expect((await agent.get('/api/v1/auth/me')).status).toBe(200);

    await new Promise((resolve) => setTimeout(resolve, 5));
    await seedAdmin({ env: { ADMIN_EMAIL: EMAIL, ADMIN_PASSWORD: 'a brand new long passphrase' }, reset: true });

    expect((await agent.get('/api/v1/auth/me')).status).toBe(401);
  });
});

describe('findAdminForSession', () => {
  it('enforces an absolute 8 hour session lifetime', async () => {
    const admin = await createAdmin();
    const loginAt = Date.now();
    const session = { adminId: admin._id.toString(), role: 'super_admin' as const, loginAt };

    expect(await findAdminForSession(session, loginAt + SESSION_TTL_MS - 1000)).not.toBeNull();
    expect(await findAdminForSession(session, loginAt + SESSION_TTL_MS + 1)).toBeNull();
  });

  it('rejects sessions without a role or login time', async () => {
    const admin = await createAdmin();
    expect(await findAdminForSession({ adminId: admin._id.toString() })).toBeNull();
    expect(await findAdminForSession(undefined)).toBeNull();
  });
});

describe('POST /api/v1/auth/logout', () => {
  it('destroys the session so the cookie stops working', async () => {
    await createAdmin();
    const app = createApp();
    const login = await request(app).post('/api/v1/auth/login').send({ email: EMAIL, password: PASSWORD });
    const cookie = sessionCookie(login)!.split(';')[0]!;
    expect(await mongoose.connection.db!.collection('sessions').countDocuments()).toBe(1);

    const res = await request(app).post('/api/v1/auth/logout').set('Cookie', cookie);
    expect(res.status).toBe(204);
    expect(sessionCookie(res)).toMatch(/hf\.sid=;.*Expires=Thu, 01 Jan 1970/i);
    expect(await mongoose.connection.db!.collection('sessions').countDocuments()).toBe(0);

    // Replaying the old cookie no longer works.
    expect((await request(app).get('/api/v1/auth/me').set('Cookie', cookie)).status).toBe(401);

    const actions = (await AuditLogModel.find().lean()).map((l) => l.action);
    expect(actions).toContain('auth.logout');
  });

  it('is idempotent without a session', async () => {
    const res = await request(createApp()).post('/api/v1/auth/logout');
    expect(res.status).toBe(204);
    expect(await AuditLogModel.countDocuments()).toBe(0);
  });
});

describe('no registration', () => {
  it.each(['/register', '/signup', '/admins'])('POST /api/v1/auth%s does not exist', async (path) => {
    const res = await request(createApp()).post(`/api/v1/auth${path}`).send({ email: EMAIL, password: PASSWORD });
    expect(res.status).toBe(404);
    expect(await AdminModel.countDocuments()).toBe(0);
  });
});
