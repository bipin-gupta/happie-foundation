import { Schema, model, type Types } from 'mongoose';

export const ADMIN_ROLES = ['super_admin'] as const;
export type AdminRole = (typeof ADMIN_ROLES)[number];
export const ADMIN_STATUSES = ['active', 'disabled'] as const;
export type AdminStatus = (typeof ADMIN_STATUSES)[number];

export interface AdminDoc {
  _id: Types.ObjectId;
  email: string;
  /** bcrypt hash. select:false, so it is only loaded when explicitly asked for. */
  passwordHash: string;
  role: AdminRole;
  status: AdminStatus;
  lastLogin: Date | null;
  /** Sessions created before this time are rejected (not in Blueprint §4). */
  passwordChangedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

const adminSchema = new Schema<AdminDoc>(
  {
    email: { type: String, required: true, trim: true, lowercase: true },
    passwordHash: { type: String, required: true, select: false },
    role: { type: String, enum: ADMIN_ROLES, default: 'super_admin' },
    status: { type: String, enum: ADMIN_STATUSES, default: 'active' },
    lastLogin: { type: Date, default: null },
    passwordChangedAt: { type: Date, default: null },
  },
  {
    timestamps: true,
    collection: 'admins',
    toJSON: {
      // Belt and braces: never serialise the hash even if it was selected.
      transform(_doc, ret: Partial<AdminDoc>) {
        delete ret.passwordHash;
        return ret;
      },
    },
  },
);

adminSchema.index({ email: 1 }, { unique: true });

export const AdminModel = model<AdminDoc>('Admin', adminSchema);
