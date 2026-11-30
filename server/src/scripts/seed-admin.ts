/**
 * Creates the single Super Administrator, or resets its password (recovery).
 *
 *   npm run seed:admin              # create; refuses if an admin exists
 *   npm run seed:admin -- --reset   # set a new password for ADMIN_EMAIL
 *
 * Reads ADMIN_EMAIL and ADMIN_PASSWORD from the environment. Allowed in
 * production: this is the documented recovery path (Blueprint §8, README).
 * Remove ADMIN_PASSWORD from the environment after running it.
 */
import { pathToFileURL } from 'node:url';
import { z } from 'zod';
import { config } from '../config/env.js';
import { connectDb, disconnectDb } from '../config/db.js';
import { AdminModel } from '../modules/auth/auth.model.js';
import { AuditLogModel } from '../modules/audit/audit.model.js';
import { AUDIT_ACTIONS, recordAudit } from '../modules/audit/audit.service.js';
import { hashPassword, passwordProblems } from '../modules/auth/password.js';

export class SeedAdminError extends Error {
  override readonly name = 'SeedAdminError';
}

const seedEnvSchema = z.object({
  ADMIN_EMAIL: z
    .string('is required but not set')
    .trim()
    .toLowerCase()
    .pipe(z.email('must be a valid email address')),
  ADMIN_PASSWORD: z.string('is required but not set'),
});

/** "admin@example.org" → "a***@example.org" */
export function maskEmail(email: string): string {
  const [local = '', domain = ''] = email.split('@');
  return `${local.slice(0, 1)}***@${domain}`;
}

function readSeedEnv(env: NodeJS.ProcessEnv): { email: string; password: string } {
  const parsed = seedEnvSchema.safeParse(env);
  if (!parsed.success) {
    const lines = parsed.error.issues.map((issue) => `  - ${issue.path.join('.')}: ${issue.message}`);
    throw new SeedAdminError(`Invalid admin seed environment:\n${lines.join('\n')}`);
  }
  const { ADMIN_EMAIL: email, ADMIN_PASSWORD: password } = parsed.data;
  const problems = passwordProblems(password, email);
  if (problems.length > 0) {
    throw new SeedAdminError(`ADMIN_PASSWORD is too weak:\n${problems.map((p) => `  - ${p}`).join('\n')}`);
  }
  return { email, password };
}

export interface SeedAdminResult {
  action: 'created' | 'reset';
  email: string;
}

export async function seedAdmin({
  env = process.env,
  reset = false,
}: { env?: NodeJS.ProcessEnv; reset?: boolean } = {}): Promise<SeedAdminResult> {
  const { email, password } = readSeedEnv(env);
  const existing = await AdminModel.find({}, { email: 1 }).lean();

  if (!reset) {
    if (existing.length > 0) {
      throw new SeedAdminError(
        `An admin already exists (${existing.map((a) => maskEmail(a.email)).join(', ')}).\n` +
          'To set a new password, run: npm run seed:admin -- --reset',
      );
    }
    const admin = await AdminModel.create({
      email,
      passwordHash: await hashPassword(password),
      role: 'super_admin',
      status: 'active',
      passwordChangedAt: new Date(),
    });
    await recordAudit({
      adminId: admin._id,
      action: AUDIT_ACTIONS.adminCreated,
      resource: 'admin',
      resourceId: admin._id.toString(),
      metadata: { via: 'seed-admin' },
    });
    return { action: 'created', email };
  }

  const admin = await AdminModel.findOne({ email });
  if (!admin) {
    const hint = existing.length
      ? `Existing admin: ${existing.map((a) => maskEmail(a.email)).join(', ')}. Set ADMIN_EMAIL to that address.`
      : 'No admin exists yet; run without --reset to create one.';
    throw new SeedAdminError(`No admin with ADMIN_EMAIL ${maskEmail(email)}. ${hint}`);
  }

  admin.passwordHash = await hashPassword(password);
  admin.status = 'active';
  // Every session created before now becomes invalid (see requireAdmin).
  admin.passwordChangedAt = new Date();
  await admin.save();
  await recordAudit({
    adminId: admin._id,
    action: AUDIT_ACTIONS.passwordReset,
    resource: 'admin',
    resourceId: admin._id.toString(),
    metadata: { via: 'seed-admin --reset' },
  });
  return { action: 'reset', email };
}

async function main(): Promise<void> {
  const reset = process.argv.includes('--reset');
  try {
    await connectDb(config.mongodbUri);
    await Promise.all([AdminModel.init(), AuditLogModel.init()]); // ensure indexes
    const result = await seedAdmin({ reset });
    console.info(
      result.action === 'created'
        ? `[seed-admin] Created super admin ${maskEmail(result.email)}.`
        : `[seed-admin] Password reset for ${maskEmail(result.email)}. Existing sessions are now invalid.`,
    );
    console.info('[seed-admin] Now remove ADMIN_PASSWORD from the environment / .env.');
  } catch (error) {
    console.error(`[seed-admin] ${error instanceof Error ? error.message : String(error)}`);
    process.exitCode = 1;
  } finally {
    await disconnectDb();
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  void main();
}
