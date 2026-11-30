import type { PageKey } from '../../types/admin'

/**
 * Query keys for admin data, as a hierarchy: ['admin', resource, ...detail].
 * Invalidating a prefix refreshes everything below it, e.g.
 * invalidateQueries({ queryKey: adminKeys.events.all }) refreshes every events
 * list page AND every event detail. Keeping them in one factory avoids typos
 * like ['admin','event'] vs ['admin','events'] silently not matching.
 */
export const adminKeys = {
  all: ['admin'] as const,
  stats: ['admin', 'stats'] as const,
  events: {
    all: ['admin', 'events'] as const,
    lists: ['admin', 'events', 'list'] as const,
    list: (params: { status?: string; page: number }) => ['admin', 'events', 'list', params] as const,
    detail: (id: string) => ['admin', 'events', 'detail', id] as const,
  },
  gallery: ['admin', 'gallery'] as const,
  pages: {
    all: ['admin', 'pages'] as const,
    list: ['admin', 'pages', 'list'] as const,
    detail: (key: PageKey) => ['admin', 'pages', 'detail', key] as const,
  },
  faqs: ['admin', 'faqs'] as const,
  settings: ['admin', 'settings'] as const,
}
