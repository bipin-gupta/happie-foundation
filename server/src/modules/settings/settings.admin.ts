import { Router } from 'express';
import { z } from 'zod';
import { validate } from '../../middleware/validate.js';
import { requireFile, singleImage } from '../../middleware/upload.js';
import { AppError } from '../../utils/AppError.js';
import { toAdminTranslatable, translatableInput, type Translatable } from '../../utils/translatable.js';
import type { ImageRef } from '../../utils/image.js';
import { deleteImagesSafely, uploadImage } from '../../integrations/cloudinary.js';
import { AUDIT_ACTIONS, auditAdmin } from '../audit/audit.service.js';
import { SOCIAL_PLATFORMS, SettingsModel, type BankDetails, type SettingsDoc, type SocialPlatform } from './settings.model.js';

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .nullable()
    .optional()
    .transform((value) => (value ? value : null)); // "" → null

const httpsUrl = z
  .url({ protocol: /^https$/, message: 'must be an https:// URL' })
  .max(500);

export const updateSettingsBodySchema = z
  .object({
    // VPA format, e.g. "name@okbank". Validated here, not in the model, so seed placeholders still load.
    upiId: z
      .string()
      .trim()
      .regex(/^[a-zA-Z0-9.\-_]{2,256}@[a-zA-Z][a-zA-Z0-9]{1,63}$/, 'must look like name@bank')
      .nullable(),
    payeeName: optionalText(100),
    bankDetails: z
      .object({
        accountName: optionalText(100),
        accountNumber: z
          .string()
          .trim()
          .regex(/^\d{6,20}$/, 'must be 6–20 digits')
          .nullable()
          .optional()
          .or(z.literal('').transform(() => null)),
        ifsc: z
          .string()
          .trim()
          .toUpperCase()
          .regex(/^[A-Z]{4}0[A-Z0-9]{6}$/, 'must be a valid IFSC code (e.g. ABCD0123456)')
          .nullable()
          .optional()
          .or(z.literal('').transform(() => null)),
        bankName: optionalText(100),
      })
      .nullable(),
    fcraRegistered: z.boolean(),
    donationNotice: translatableInput(1_000).nullable(),
    socialLinks: z
      .array(z.object({ platform: z.enum(SOCIAL_PLATFORMS), url: httpsUrl }))
      .max(10)
      .refine((links) => new Set(links.map((l) => l.platform)).size === links.length, 'one link per platform'),
    contactDetails: z.object({
      email: z.email().max(254).nullable().or(z.literal('').transform(() => null)),
      phone: optionalText(30),
      address: translatableInput(500).nullable(),
    }),
  })
  .strict();
type UpdateSettingsBody = z.output<typeof updateSettingsBodySchema>;

export interface AdminSettings {
  upiId: string | null;
  payeeName: string | null;
  qrImage: ImageRef | null;
  bankDetails: { accountName: string; accountNumber: string; ifsc: string; bankName: string } | null;
  fcraRegistered: boolean;
  donationNotice: Required<Translatable> | null;
  socialLinks: { platform: SocialPlatform; url: string }[];
  contactDetails: { email: string | null; phone: string | null; address: Required<Translatable> | null };
  updatedAt: string | null;
}

function toAdminBank(bank: BankDetails | null | undefined): AdminSettings['bankDetails'] {
  if (!bank) return null;
  return {
    accountName: bank.accountName ?? '',
    accountNumber: bank.accountNumber ?? '',
    ifsc: bank.ifsc ?? '',
    bankName: bank.bankName ?? '',
  };
}

function toAdminSettings(doc: SettingsDoc | null): AdminSettings {
  return {
    upiId: doc?.upiId ?? null,
    payeeName: doc?.payeeName ?? null,
    qrImage: doc?.qrImage ? { url: doc.qrImage.url, publicId: doc.qrImage.publicId } : null,
    bankDetails: toAdminBank(doc?.bankDetails),
    fcraRegistered: doc?.fcraRegistered ?? false,
    donationNotice: toAdminTranslatable(doc?.donationNotice),
    socialLinks: (doc?.socialLinks ?? []).map(({ platform, url }) => ({ platform, url })),
    contactDetails: {
      email: doc?.contactDetails?.email ?? null,
      phone: doc?.contactDetails?.phone ?? null,
      address: toAdminTranslatable(doc?.contactDetails?.address),
    },
    updatedAt: doc ? doc.updatedAt.toISOString() : null,
  };
}

async function findSettings() {
  return SettingsModel.findOne({ singleton: true });
}

export const adminSettingsRouter = Router();

/** Never 404s: before the first save it returns empty defaults for the form. */
adminSettingsRouter.get('/', async (_req, res) => {
  res.json({ data: toAdminSettings((await findSettings())?.toObject() ?? null) });
});

adminSettingsRouter.put('/', validate({ body: updateSettingsBodySchema }), async (req, res) => {
  const body = req.body as UpdateSettingsBody;
  const settings = (await findSettings()) ?? new SettingsModel({});
  settings.set(body);
  // Field names only: values (bank details!) never go into the audit log.
  const changed = settings.modifiedPaths().filter((path) => !path.includes('.'));
  await settings.save();
  await auditAdmin(req, { action: AUDIT_ACTIONS.settingsUpdate, resource: 'settings', metadata: { fields: changed } });
  res.json({ data: toAdminSettings(settings.toObject()) });
});

adminSettingsRouter.put('/qr', singleImage(), async (req, res) => {
  const file = requireFile(req);
  const image = await uploadImage(file.buffer, 'settings');
  const settings = (await findSettings()) ?? new SettingsModel({});
  const previous = settings.qrImage?.publicId;
  settings.qrImage = image;
  await settings.save();
  const failedAssetDeletes = previous ? await deleteImagesSafely([previous]) : [];
  await auditAdmin(req, {
    action: AUDIT_ACTIONS.settingsQrUpload,
    resource: 'settings',
    metadata: { publicId: image.publicId, failedAssetDeletes },
  });
  res.json({ data: toAdminSettings(settings.toObject()) });
});

adminSettingsRouter.delete('/qr', async (req, res) => {
  const settings = await findSettings();
  const previous = settings?.qrImage?.publicId;
  if (!settings || !previous) throw new AppError(404, 'NOT_FOUND', 'No QR image is set');
  settings.qrImage = null;
  await settings.save();
  const failedAssetDeletes = await deleteImagesSafely([previous]);
  await auditAdmin(req, {
    action: AUDIT_ACTIONS.settingsQrRemove,
    resource: 'settings',
    metadata: { publicId: previous, failedAssetDeletes },
  });
  res.json({ data: toAdminSettings(settings.toObject()) });
});
