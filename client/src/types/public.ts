/** Public API shapes (localised strings; images are URLs only). See docs/API.md. */

export interface PublicEventSummary {
  id: string
  slug: string
  title: string
  description: string
  startsAt: string
  endsAt: string | null
  location: string | null
  coverImage: { url: string } | null
}

export interface PublicEvent extends PublicEventSummary {
  gallery: { url: string }[]
}

export interface PublicPaginated<T> {
  items: T[]
  page: number
  limit: number
  total: number
  totalPages: number
}

export type EventWhen = 'upcoming' | 'past'

export interface PublicGalleryItem {
  id: string
  title: string
  image: { url: string }
  category: string | null
  eventId: string | null
}

export interface PublicPage {
  key: string
  sections: { key: string; heading: string; body: string }[]
  updatedAt: string
}

export interface PublicSettings {
  payeeName: string | null
  upiId: string | null
  qrImage: { url: string } | null
  donationNotice: string | null
  fcraRegistered: boolean
  socialLinks: { platform: 'facebook' | 'instagram' | 'youtube' | 'x' | 'linkedin'; url: string }[]
  contactDetails: { email: string | null; phone: string | null; address: string | null }
}
