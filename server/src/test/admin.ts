import request from 'supertest';
import type { Express } from 'express';
import { createApp } from '../app.js';
import { AdminModel } from '../modules/auth/auth.model.js';
import { AuditLogModel, type AuditLogDoc } from '../modules/audit/audit.model.js';
import { hashPassword } from '../modules/auth/password.js';

export const CLIENT_ORIGIN = 'http://localhost:5173';
export const EVIL_ORIGIN = 'https://evil.example';

/** Creates the admin and returns a supertest agent holding its session cookie. */
export async function signedInAgent(app: Express = createApp()) {
  await AdminModel.create({ email: 'owner@example.org', passwordHash: await hashPassword('test passphrase 123') });
  const agent = request.agent(app);
  const res = await agent
    .post('/api/v1/auth/login')
    .set('Origin', CLIENT_ORIGIN)
    .send({ email: 'owner@example.org', password: 'test passphrase 123' });
  if (res.status !== 200) throw new Error(`login failed: ${res.status}`);
  return agent;
}

export async function auditLogs(action?: string): Promise<AuditLogDoc[]> {
  return AuditLogModel.find(action ? { action } : { action: { $not: /^auth\./ } })
    .sort({ _id: 1 })
    .lean<AuditLogDoc[]>();
}
