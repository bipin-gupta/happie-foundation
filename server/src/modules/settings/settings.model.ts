import { Schema, model, type Types } from 'mongoose';
import { translatableSchema, type Translatable } from '../../utils/translatable.js';
import { imageSchema, type ImageRef } from '../../utils/image.js';

export const SOCIAL_PLATFORMS = ['facebook', 'instagram', 'youtube', 'x', 'linkedin'] as const;
export type SocialPlatform = (typeof SOCIAL_PLATFORMS)[number];

export interface BankDetails {
  accountName?: string;
  accountNumber?: string;
  ifsc?: string;
  bankName?: string;
}

export interface SettingsDoc {
  _id: Types.ObjectId;
  /** Always true; the unique index on it allows only one settings document. */
  singleton: boolean;
  upiId?: string | null;
  payeeName?: string | null;
  qrImage?: ImageRef | null;
  /** INTERNAL: never exposed by /settings/public. */
  bankDetails?: BankDetails | null;
  fcraRegistered: boolean;
  donationNotice?: Translatable | null;
  socialLinks: { platform: SocialPlatform; url: string }[];
  contactDetails?: { email?: string; phone?: string; address?: Translatable | null } | null;
  createdAt: Date;
  updatedAt: Date;
}

const settingsSchema = new Schema<SettingsDoc>(
  {
    singleton: {
      type: Boolean,
      default: true,
      immutable: true,
      validate: { validator: (value: boolean) => value === true, message: 'singleton must be true' },
    },
    // Format is validated by the admin Zod schema (M4); the model accepts placeholders.
    upiId: { type: String, trim: true, default: null },
    payeeName: { type: String, trim: true, default: null },
    qrImage: { type: imageSchema, default: null },
    bankDetails: {
      type: new Schema<BankDetails>(
        {
          accountName: { type: String, trim: true },
          accountNumber: { type: String, trim: true },
          ifsc: { type: String, trim: true, uppercase: true },
          bankName: { type: String, trim: true },
        },
        { _id: false },
      ),
      default: null,
    },
    fcraRegistered: { type: Boolean, default: false },
    donationNotice: { type: translatableSchema, default: null },
    socialLinks: {
      type: [
        new Schema(
          {
            platform: { type: String, enum: SOCIAL_PLATFORMS, required: true },
            url: { type: String, trim: true, required: true },
          },
          { _id: false },
        ),
      ],
      default: [],
    },
    contactDetails: {
      type: new Schema(
        {
          email: { type: String, trim: true, lowercase: true },
          phone: { type: String, trim: true },
          address: { type: translatableSchema, default: null },
        },
        { _id: false },
      ),
      default: null,
    },
  },
  { timestamps: true, collection: 'settings' },
);

settingsSchema.index({ singleton: 1 }, { unique: true });

export const SettingsModel = model<SettingsDoc>('Settings', settingsSchema);
