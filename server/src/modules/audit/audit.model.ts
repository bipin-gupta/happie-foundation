import { Schema, model, type Types } from 'mongoose';

export interface AuditLogDoc {
  _id: Types.ObjectId;
  /** Null when no admin is known, e.g. a failed login with an unknown email. */
  adminId: Types.ObjectId | null;
  action: string;
  resource: string;
  resourceId: string | null;
  timestamp: Date;
  metadata: Record<string, unknown>;
}

const auditLogSchema = new Schema<AuditLogDoc>(
  {
    adminId: { type: Schema.Types.ObjectId, ref: 'Admin', default: null },
    action: { type: String, required: true },
    resource: { type: String, required: true },
    resourceId: { type: String, default: null },
    timestamp: { type: Date, default: () => new Date() },
    metadata: { type: Schema.Types.Mixed, default: {} },
  },
  { collection: 'auditLogs', minimize: false },
);

auditLogSchema.index({ timestamp: -1 });
auditLogSchema.index({ adminId: 1, timestamp: -1 });
auditLogSchema.index({ action: 1, timestamp: -1 });

export const AuditLogModel = model<AuditLogDoc>('AuditLog', auditLogSchema);
