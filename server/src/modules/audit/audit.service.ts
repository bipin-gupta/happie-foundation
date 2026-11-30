import type { Types } from 'mongoose';
import { AuditLogModel } from './audit.model.js';

export const AUDIT_ACTIONS = {
  loginSuccess: 'auth.login.success',
  loginFailure: 'auth.login.failure',
  logout: 'auth.logout',
  adminCreated: 'admin.created',
  passwordReset: 'admin.password.reset',
} as const;
export type AuditAction = (typeof AUDIT_ACTIONS)[keyof typeof AUDIT_ACTIONS];

export interface AuditEntry {
  adminId?: Types.ObjectId | string | null;
  action: AuditAction;
  resource: string;
  resourceId?: string | null;
  metadata?: Record<string, unknown>;
}

/**
 * Writes an audit entry. Never throws: a failed audit write is logged but
 * must not break the action being audited (e.g. a login).
 */
export async function recordAudit(entry: AuditEntry): Promise<void> {
  try {
    await AuditLogModel.create({
      adminId: entry.adminId ?? null,
      action: entry.action,
      resource: entry.resource,
      resourceId: entry.resourceId ?? null,
      metadata: entry.metadata ?? {},
    });
  } catch (error) {
    console.error('[audit] failed to write audit log:', entry.action, error);
  }
}
