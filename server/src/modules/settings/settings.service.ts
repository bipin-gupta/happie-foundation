import { localize, type Lang } from '../../utils/translatable.js';
import { toPublicImage } from '../../utils/image.js';
import { SettingsModel, type SettingsDoc, type SocialPlatform } from './settings.model.js';

export interface PublicSettings {
  payeeName: string | null;
  upiId: string | null;
  qrImage: { url: string } | null;
  donationNotice: string | null;
  fcraRegistered: boolean;
  socialLinks: { platform: SocialPlatform; url: string }[];
  contactDetails: { email: string | null; phone: string | null; address: string | null };
}

/**
 * Builds the response field by field (an allow-list), so internal fields
 * such as bankDetails or ones added later can never leak by accident.
 */
export async function getPublicSettings(lang: Lang): Promise<PublicSettings | null> {
  const doc = await SettingsModel.findOne({ singleton: true }).lean<SettingsDoc>();
  if (!doc) return null;
  return {
    payeeName: doc.payeeName ?? null,
    upiId: doc.upiId ?? null,
    qrImage: toPublicImage(doc.qrImage),
    donationNotice: localize(doc.donationNotice, lang),
    fcraRegistered: doc.fcraRegistered,
    socialLinks: doc.socialLinks.map(({ platform, url }) => ({ platform, url })),
    contactDetails: {
      email: doc.contactDetails?.email ?? null,
      phone: doc.contactDetails?.phone ?? null,
      address: localize(doc.contactDetails?.address, lang),
    },
  };
}
