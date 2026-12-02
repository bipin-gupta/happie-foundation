import type { PublicEvent, PublicEventSummary, PublicGalleryItem, PublicSettings } from '../types/public'

export function summary(n: number, overrides: Partial<PublicEventSummary> = {}): PublicEventSummary {
  return {
    id: `e${n}`,
    slug: `event-${n}`,
    title: `Event ${n}`,
    description: `Description ${n}`,
    startsAt: '2026-12-10T04:30:00.000Z', // 10:00 IST
    endsAt: null,
    location: null,
    coverImage: null,
    ...overrides,
  }
}

export const page = <T>(items: T[], pageNo = 1, totalPages = 1) => ({
  items,
  page: pageNo,
  limit: 9,
  total: totalPages * 9,
  totalPages,
})

export function fullEvent(overrides: Partial<PublicEvent> = {}): PublicEvent {
  return { ...summary(1), gallery: [], ...overrides }
}

export function photo(id: string, title: string, category: string | null = null): PublicGalleryItem {
  return { id, title, image: { url: `https://res.cloudinary.com/demo/image/upload/v1/${id}.jpg` }, category, eventId: null }
}

export function settings(overrides: Partial<PublicSettings> = {}): PublicSettings {
  return {
    payeeName: null,
    upiId: null,
    qrImage: null,
    donationNotice: null,
    fcraRegistered: false,
    socialLinks: [],
    contactDetails: { email: null, phone: null, address: null },
    ...overrides,
  }
}
