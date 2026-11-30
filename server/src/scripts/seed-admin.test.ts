import { describe, expect, it } from 'vitest';
import { useTestDb } from '../test/db.js';
import { AdminModel } from '../modules/auth/auth.model.js';
import { AuditLogModel } from '../modules/audit/audit.model.js';
import { verifyPassword } from '../modules/auth/password.js';
import { SeedAdminError, maskEmail, seedAdmin } from './seed-admin.js';

useTestDb();

const EMAIL = 'owner@example.org';
const PASSWORD = 'river lantern mango 42';
const env = (overrides: Record<string, string | undefined> = {}) => ({
  ADMIN_EMAIL: EMAIL,
  ADMIN_PASSWORD: PASSWORD,
  ...overrides,
});

async function storedHash() {
  const admin = await AdminModel.findOne({ email: EMAIL }).select('+passwordHash').lean();
  return admin!.passwordHash;
}

describe('seedAdmin', () => {
  it('creates the super admin with a bcrypt hash and audits it', async () => {
    await expect(seedAdmin({ env: env() })).resolves.toEqual({ action: 'created', email: EMAIL });

    const admin = await AdminModel.findOne({ email: EMAIL }).select('+passwordHash').lean();
    expect(admin).toMatchObject({ role: 'super_admin', status: 'active' });
    expect(admin!.passwordHash).not.toBe(PASSWORD);
    expect(await verifyPassword(PASSWORD, admin!.passwordHash)).toBe(true);

    const audit = await AuditLogModel.findOne({ action: 'admin.created' }).lean();
    expect(audit?.adminId?.toString()).toBe(admin!._id.toString());
  });

  it('normalises the email', async () => {
    await seedAdmin({ env: env({ ADMIN_EMAIL: '  Owner@Example.ORG ' }) });
    expect(await AdminModel.countDocuments({ email: EMAIL })).toBe(1);
  });

  it('refuses when an admin already exists, without --reset', async () => {
    await seedAdmin({ env: env() });
    await expect(seedAdmin({ env: env({ ADMIN_EMAIL: 'other@example.org' }) })).rejects.toThrow(
      /already exists \(o\*\*\*@example\.org\)[\s\S]*--reset/,
    );
    expect(await AdminModel.countDocuments()).toBe(1);
  });

  it('rejects weak passwords and never echoes them', async () => {
    for (const weak of ['short', 'owner-owner-owner', 'password-password', 'zzzzzzzzzzzzzzzz']) {
      const error = await seedAdmin({ env: env({ ADMIN_PASSWORD: weak }) }).catch((e: unknown) => e);
      expect(error).toBeInstanceOf(SeedAdminError);
      expect((error as Error).message).toMatch(/too weak/);
      expect((error as Error).message).not.toContain(weak);
    }
    expect(await AdminModel.countDocuments()).toBe(0);
  });

  it('requires ADMIN_EMAIL and ADMIN_PASSWORD', async () => {
    await expect(seedAdmin({ env: {} })).rejects.toThrow(/ADMIN_EMAIL[\s\S]*ADMIN_PASSWORD/);
    await expect(seedAdmin({ env: env({ ADMIN_EMAIL: 'nope' }) })).rejects.toThrow(/ADMIN_EMAIL/);
  });

  it('--reset sets a new password, re-activates, invalidates sessions and audits', async () => {
    await seedAdmin({ env: env() });
    await AdminModel.updateOne({ email: EMAIL }, { status: 'disabled' });
    const before = await AdminModel.findOne({ email: EMAIL }).lean();

    const newPassword = 'a completely different phrase';
    await expect(seedAdmin({ env: env({ ADMIN_PASSWORD: newPassword }), reset: true })).resolves.toEqual({
      action: 'reset',
      email: EMAIL,
    });

    const hash = await storedHash();
    expect(await verifyPassword(newPassword, hash)).toBe(true);
    expect(await verifyPassword(PASSWORD, hash)).toBe(false);

    const after = await AdminModel.findOne({ email: EMAIL }).lean();
    expect(after?.status).toBe('active');
    expect(after!.passwordChangedAt!.getTime()).toBeGreaterThanOrEqual(before!.passwordChangedAt!.getTime());

    const audit = await AuditLogModel.findOne({ action: 'admin.password.reset' }).lean();
    expect(audit?.metadata).toEqual({ via: 'seed-admin --reset' });
    expect(JSON.stringify(audit)).not.toContain(newPassword);
  });

  it('--reset refuses for an email that is not the admin', async () => {
    await seedAdmin({ env: env() });
    await expect(seedAdmin({ env: env({ ADMIN_EMAIL: 'stranger@example.org' }), reset: true })).rejects.toThrow(
      /No admin with ADMIN_EMAIL s\*\*\*@example\.org\. Existing admin: o\*\*\*@example\.org/,
    );
  });

  it('--reset also validates password strength', async () => {
    await seedAdmin({ env: env() });
    await expect(seedAdmin({ env: env({ ADMIN_PASSWORD: 'tiny' }), reset: true })).rejects.toThrow(/too weak/);
  });
});

describe('maskEmail', () => {
  it('hides most of the local part', () => {
    expect(maskEmail('owner@example.org')).toBe('o***@example.org');
  });
});
