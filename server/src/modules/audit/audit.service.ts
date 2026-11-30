import type { Request } from 'express';
import type { Types } from 'mongoose';
import { AuditLogModel } from './audit.model.js';

export const AUDIT_ACTIONS = {
  loginSuccess: 'auth.login.success',
  loginFailure: 'auth.login.failure',
  logout: 'auth.logout',
  adminCreated: 'admin.created',
  passwordReset: 'admin.password.reset',
  // Content management (M4)
  eventCreate: 'event.create',
  eventUpdate: 'event.update',
  eventDelete: 'event.delete',
  eventStatus: 'event.status',
  eventCoverUpload: 'event.cover.upload',
  eventCoverRemove: 'event.cover.remove',
  eventGalleryAdd: 'event.gallery.add',
  eventGalleryRemove: 'event.gallery.remove',
  galleryCreate: 'gallery.create',
  galleryUpdate: 'gallery.update',
  galleryDelete: 'gallery.delete',
  galleryReorder: 'gallery.reorder',
  pageUpdate: 'page.update',
  faqCreate: 'faq.create',
  faqUpdate: 'faq.update',
  faqDelete: 'faq.delete',
  faqReorder: 'faq.reorder',
  settingsUpdate: 'settings.update',
  settingsQrUpload: 'settings.qr.upload',
  settingsQrRemove: 'settings.qr.remove',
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

/**
 * Audit helper for admin routes: fills in the signed-in admin and IP.
 * Metadata should hold field names and ids, never values like bank details.
 */
export function auditAdmin(
  req: Request,
  entry: Omit<AuditEntry, 'adminId'>,
): Promise<void> {
  return recordAudit({
    ...entry,
    adminId: req.admin?.id ?? null,
    metadata: { ...entry.metadata, ip: req.ip },
  });
}
