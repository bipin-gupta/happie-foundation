import { api } from './api'
import type { Lang } from '../hooks/useLang'
import type {
  EventWhen,
  PublicEvent,
  PublicEventSummary,
  PublicGalleryItem,
  PublicPage,
  PublicPaginated,
  PublicSettings,
} from '../types/public'

export const EVENTS_PAGE_SIZE = 9

const qs = (params: Record<string, string | number>) =>
  new URLSearchParams(Object.entries(params).map(([k, v]) => [k, String(v)])).toString()

export const publicApi = {
  events: (when: EventWhen, page: number, lang: Lang, limit = EVENTS_PAGE_SIZE) =>
    api.get<PublicPaginated<PublicEventSummary>>(`/events?${qs({ status: when, page, limit, lang })}`),
  event: (slug: string, lang: Lang) => api.get<PublicEvent>(`/events/${encodeURIComponent(slug)}?${qs({ lang })}`),
  gallery: (lang: Lang) => api.get<PublicGalleryItem[]>(`/gallery?${qs({ lang })}`),
  page: (key: 'home' | 'about' | 'privacy', lang: Lang) => api.get<PublicPage>(`/pages/${key}?${qs({ lang })}`),
  settings: (lang: Lang) => api.get<PublicSettings>(`/settings/public?${qs({ lang })}`),
}

/**
 * Public query keys all start with 'public' and end with the language, so
 * switching language refetches, and one invalidateQueries({ queryKey: ['public'] })
 * refreshes everything after an admin edit (see lib/queryClient.ts).
 */
export const publicKeys = {
  all: ['public'] as const,
  events: (when: EventWhen, lang: Lang) => ['public', 'events', when, lang] as const,
  eventsPreview: (lang: Lang) => ['public', 'events', 'preview', lang] as const,
  event: (slug: string, lang: Lang) => ['public', 'event', slug, lang] as const,
  gallery: (lang: Lang) => ['public', 'gallery', lang] as const,
  page: (key: string, lang: Lang) => ['public', 'page', key, lang] as const,
  settings: (lang: Lang) => ['public', 'settings', lang] as const,
}
