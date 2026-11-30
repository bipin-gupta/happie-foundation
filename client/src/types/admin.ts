/** Admin API shapes (mirror the server's toAdmin* functions). */

export type ContentStatus = 'draft' | 'published'

/** All languages; untranslated ones are "". */
export interface Translations {
  en: string
  hi: string
  mr: string
}
/** What the server accepts: English required, others optional. */
export interface TranslationsInput {
  en: string
  hi?: string
  mr?: string
}

export interface ImageRef {
  url: string
  publicId: string
}

export interface AdminEvent {
  id: string
  slug: string
  title: Translations
  description: Translations
  startsAt: string
  endsAt: string | null
  location: Translations | null
  coverImage: ImageRef | null
  gallery: ImageRef[]
  status: ContentStatus
  createdAt: string
  updatedAt: string
}

export interface EventInput {
  title: TranslationsInput
  description: TranslationsInput
  startsAt: string
  endsAt: string | null
  location: TranslationsInput | null
  status?: ContentStatus
}

export interface Paginated<T> {
  items: T[]
  page: number
  limit: number
  total: number
  totalPages: number
}

export interface AdminGalleryItem {
  id: string
  title: Translations
  image: ImageRef
  category: string | null
  eventId: string | null
  displayOrder: number
  status: ContentStatus
  createdAt: string
}

export interface GalleryItemInput {
  title?: TranslationsInput
  category?: string | null
  eventId?: string | null
  status?: ContentStatus
}

export type PageKey = 'home' | 'about' | 'privacy'
export const PAGE_KEYS: readonly PageKey[] = ['home', 'about', 'privacy']

export interface PageSection {
  key: string
  heading: Translations
  body: Translations
}

export interface AdminPage {
  key: PageKey
  sections: PageSection[]
  status: ContentStatus
  updatedAt: string | null
}

export interface PageInput {
  sections: { key: string; heading: TranslationsInput; body: TranslationsInput }[]
  status: ContentStatus
}

export interface AdminFaq {
  id: string
  question: Translations
  answer: Translations
  order: number
  status: ContentStatus
}

export interface FaqInput {
  question?: TranslationsInput
  answer?: TranslationsInput
  status?: ContentStatus
}

export const SOCIAL_PLATFORMS = ['facebook', 'instagram', 'youtube', 'x', 'linkedin'] as const
export type SocialPlatform = (typeof SOCIAL_PLATFORMS)[number]

export interface AdminSettings {
  upiId: string | null
  payeeName: string | null
  qrImage: ImageRef | null
  bankDetails: { accountName: string; accountNumber: string; ifsc: string; bankName: string } | null
  fcraRegistered: boolean
  donationNotice: Translations | null
  socialLinks: { platform: SocialPlatform; url: string }[]
  contactDetails: { email: string | null; phone: string | null; address: Translations | null }
  updatedAt: string | null
}

export type SettingsInput = Omit<AdminSettings, 'qrImage' | 'updatedAt' | 'donationNotice' | 'contactDetails'> & {
  donationNotice: TranslationsInput | null
  contactDetails: { email: string | null; phone: string | null; address: TranslationsInput | null }
}

export interface AdminStats {
  events: { total: number; published: number; draft: number; upcoming: number }
  gallery: { total: number; published: number }
  faqs: { total: number; published: number }
}
