import type { AdminEvent, AdminFaq, AdminGalleryItem, AdminSettings, Translations } from '../types/admin'

export const tr = (en: string): Translations => ({ en, hi: '', mr: '' })

export function makeEvent(overrides: Partial<AdminEvent> = {}): AdminEvent {
  return {
    id: 'e1',
    slug: 'tree-planting',
    title: tr('Tree Planting'),
    description: tr('Join us.'),
    startsAt: '2026-12-10T04:30:00.000Z',
    endsAt: null,
    location: null,
    coverImage: null,
    gallery: [],
    status: 'draft',
    createdAt: '2026-11-01T00:00:00.000Z',
    updatedAt: '2026-11-01T00:00:00.000Z',
    ...overrides,
  }
}

export const paginated = <T>(items: T[]) => ({ items, page: 1, limit: 20, total: items.length, totalPages: 1 })

export function makeGalleryItem(id: string, title: string, overrides: Partial<AdminGalleryItem> = {}): AdminGalleryItem {
  return {
    id,
    title: tr(title),
    image: { url: `https://res.cloudinary.test/${id}.jpg`, publicId: `happie/gallery/${id}` },
    category: null,
    eventId: null,
    displayOrder: 0,
    status: 'published',
    createdAt: '2026-11-01T00:00:00.000Z',
    ...overrides,
  }
}

export function makeFaq(id: string, question: string, overrides: Partial<AdminFaq> = {}): AdminFaq {
  return { id, question: tr(question), answer: tr(`Answer to ${question}`), order: 0, status: 'published', ...overrides }
}

export function makeSettings(overrides: Partial<AdminSettings> = {}): AdminSettings {
  return {
    upiId: null,
    payeeName: null,
    qrImage: null,
    bankDetails: null,
    fcraRegistered: false,
    donationNotice: null,
    socialLinks: [],
    contactDetails: { email: null, phone: null, address: null },
    updatedAt: null,
    ...overrides,
  }
}

/** A File of a given size and type, for upload tests. */
export function makeFile(name: string, type = 'image/png', size = 1024): File {
  return new File([new Uint8Array(size)], name, { type })
}
