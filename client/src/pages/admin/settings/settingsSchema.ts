import { z } from 'zod'
import type { TFunction } from 'i18next'
import { EMPTY_TRANSLATIONS, optionalTranslations, translationsSchema } from '../../../utils/translationSchema'
import { SOCIAL_PLATFORMS, type AdminSettings, type SettingsInput } from '../../../types/admin'

/** Empty string or a value matching `regex`. Mirrors the server's checks. */
const optionalMatch = (regex: RegExp, message: string) =>
  z
    .string()
    .trim()
    .refine((v) => v === '' || regex.test(v), message)

export function createSettingsSchema(t: TFunction) {
  return z.object({
    upiId: optionalMatch(/^[a-zA-Z0-9.\-_]{2,256}@[a-zA-Z][a-zA-Z0-9]{1,63}$/, t('admin.settings.errors.upi')),
    payeeName: z.string().trim().max(100, t('admin.validation.tooLong', { max: 100 })),
    fcraRegistered: z.boolean(),
    donationNotice: translationsSchema(t, 1_000, { required: false }),
    bank: z.object({
      accountName: z.string().trim().max(100),
      accountNumber: optionalMatch(/^\d{6,20}$/, t('admin.settings.errors.accountNumber')),
      ifsc: optionalMatch(/^[A-Za-z]{4}0[A-Za-z0-9]{6}$/, t('admin.settings.errors.ifsc')),
      bankName: z.string().trim().max(100),
    }),
    contactEmail: z
      .string()
      .trim()
      .refine((v) => v === '' || z.email().safeParse(v).success, t('admin.settings.errors.email')),
    contactPhone: z.string().trim().max(30),
    contactAddress: translationsSchema(t, 500, { required: false }),
    socialLinks: z
      .array(
        z.object({
          platform: z.enum(SOCIAL_PLATFORMS),
          url: z
            .string()
            .trim()
            .refine((v) => /^https:\/\/\S+$/.test(v), t('admin.settings.errors.url')),
        }),
      )
      .max(SOCIAL_PLATFORMS.length)
      .superRefine((links, ctx) => {
        const seen = new Set<string>()
        links.forEach((link, index) => {
          if (seen.has(link.platform)) {
            ctx.addIssue({ code: 'custom', path: [index, 'platform'], message: t('admin.settings.errors.duplicatePlatform') })
          }
          seen.add(link.platform)
        })
      }),
  })
}

export type SettingsFormValues = z.output<ReturnType<typeof createSettingsSchema>>

export function settingsToFormValues(settings: AdminSettings): SettingsFormValues {
  return {
    upiId: settings.upiId ?? '',
    payeeName: settings.payeeName ?? '',
    fcraRegistered: settings.fcraRegistered,
    donationNotice: settings.donationNotice ?? EMPTY_TRANSLATIONS,
    bank: settings.bankDetails ?? { accountName: '', accountNumber: '', ifsc: '', bankName: '' },
    contactEmail: settings.contactDetails.email ?? '',
    contactPhone: settings.contactDetails.phone ?? '',
    contactAddress: settings.contactDetails.address ?? EMPTY_TRANSLATIONS,
    socialLinks: settings.socialLinks,
  }
}

export function formValuesToSettingsInput(values: SettingsFormValues): SettingsInput {
  const bankEmpty = Object.values(values.bank).every((v) => v.trim() === '')
  return {
    upiId: values.upiId || null,
    payeeName: values.payeeName || null,
    fcraRegistered: values.fcraRegistered,
    donationNotice: optionalTranslations(values.donationNotice),
    bankDetails: bankEmpty ? null : values.bank,
    socialLinks: values.socialLinks,
    contactDetails: {
      email: values.contactEmail || null,
      phone: values.contactPhone || null,
      address: optionalTranslations(values.contactAddress),
    },
  }
}

/** Maps server error paths (e.g. "bankDetails.ifsc") onto this form's field names. */
export function serverPathToField(path: string): string {
  return path
    .replace(/^bankDetails\./, 'bank.')
    .replace(/^contactDetails\.email$/, 'contactEmail')
    .replace(/^contactDetails\.phone$/, 'contactPhone')
    .replace(/^contactDetails\.address\./, 'contactAddress.')
}
