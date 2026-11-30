import type { Types } from 'mongoose';
import type { SessionData } from 'express-session';
import { SESSION_TTL_MS } from '../../config/session.js';
import { AdminModel, type AdminDoc, type AdminRole } from './auth.model.js';
import { getDummyHash, verifyPassword } from './password.js';

export interface PublicAdmin {
  id: string;
  email: string;
  role: AdminRole;
  lastLogin: string | null;
}

export type LoginFailureReason = 'unknown_email' | 'wrong_password' | 'disabled';

export type CredentialsResult =
  | { ok: true; admin: AdminDoc }
  | { ok: false; reason: LoginFailureReason; adminId: Types.ObjectId | null };

/**
 * Checks email + password. The reason is for the audit log only; callers
 * must give the client the same response for every failure.
 */
export async function verifyCredentials(email: string, password: string): Promise<CredentialsResult> {
  const admin = await AdminModel.findOne({ email: email.toLowerCase() })
    .select('+passwordHash')
    .lean<AdminDoc>();

  if (!admin) {
    // Do the same bcrypt work as a real check, so response time doesn't
    // reveal whether the email exists.
    await verifyPassword(password, await getDummyHash());
    return { ok: false, reason: 'unknown_email', adminId: null };
  }
  if (!(await verifyPassword(password, admin.passwordHash))) {
    return { ok: false, reason: 'wrong_password', adminId: admin._id };
  }
  if (admin.status !== 'active') {
    return { ok: false, reason: 'disabled', adminId: admin._id };
  }
  return { ok: true, admin };
}

export async function recordSuccessfulLogin(adminId: Types.ObjectId): Promise<Date> {
  const now = new Date();
  await AdminModel.updateOne({ _id: adminId }, { lastLogin: now });
  return now;
}

/**
 * Re-checks the session against the database on every admin request, so a
 * disabled account or a password reset takes effect immediately.
 */
export async function findAdminForSession(
  session: Partial<SessionData> | undefined,
  now: number = Date.now(),
): Promise<PublicAdmin | null> {
  if (!session?.adminId || session.role !== 'super_admin' || !session.loginAt) return null;

  // Absolute lifetime: express-session would otherwise extend the server-side
  // expiry on every request.
  if (now - session.loginAt > SESSION_TTL_MS) return null;

  const admin = await AdminModel.findById(session.adminId).lean<AdminDoc>();
  if (!admin || admin.status !== 'active' || admin.role !== 'super_admin') return null;
  if (admin.passwordChangedAt && session.loginAt < admin.passwordChangedAt.getTime()) return null;

  return toPublicAdmin(admin);
}

export function toPublicAdmin(admin: Pick<AdminDoc, '_id' | 'email' | 'role' | 'lastLogin'>): PublicAdmin {
  return {
    id: admin._id.toString(),
    email: admin.email,
    role: admin.role,
    lastLogin: admin.lastLogin ? admin.lastLogin.toISOString() : null,
  };
}
