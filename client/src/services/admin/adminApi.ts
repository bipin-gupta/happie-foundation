import { api } from '../api'
import type {
  AdminEvent,
  AdminFaq,
  AdminGalleryItem,
  AdminPage,
  AdminSettings,
  AdminStats,
  ContentStatus,
  EventInput,
  FaqInput,
  GalleryItemInput,
  PageInput,
  PageKey,
  Paginated,
  SettingsInput,
} from '../../types/admin'

export const EVENTS_PAGE_SIZE = 20

export const adminApi = {
  stats: () => api.get<AdminStats>('/admin/stats'),

  events: {
    list: ({ status, page }: { status?: ContentStatus; page: number }) => {
      const params = new URLSearchParams({ page: String(page), limit: String(EVENTS_PAGE_SIZE) })
      if (status) params.set('status', status)
      return api.get<Paginated<AdminEvent>>(`/admin/events?${params.toString()}`)
    },
    /** Short list for pickers (e.g. linking a gallery photo to an event). */
    options: () => api.get<Paginated<AdminEvent>>('/admin/events?page=1&limit=50'),
    get: (id: string) => api.get<AdminEvent>(`/admin/events/${id}`),
    create: (input: EventInput) => api.post<AdminEvent>('/admin/events', input),
    update: (id: string, input: Partial<EventInput>) => api.patch<AdminEvent>(`/admin/events/${id}`, input),
    setStatus: (id: string, status: ContentStatus) =>
      api.patch<AdminEvent>(`/admin/events/${id}/status`, { status }),
    remove: (id: string) => api.delete(`/admin/events/${id}`),
    uploadCover: (id: string, file: File) => api.upload<AdminEvent>(`/admin/events/${id}/cover`, file, { method: 'PUT' }),
    removeCover: (id: string) => api.delete<AdminEvent>(`/admin/events/${id}/cover`),
    addGalleryImage: (id: string, file: File) => api.upload<AdminEvent>(`/admin/events/${id}/gallery`, file),
    removeGalleryImage: (id: string, publicId: string) =>
      api.delete<AdminEvent>(`/admin/events/${id}/gallery/${encodeURIComponent(publicId)}`),
  },

  gallery: {
    list: () => api.get<AdminGalleryItem[]>('/admin/gallery'),
    upload: (file: File, data?: GalleryItemInput) => api.upload<AdminGalleryItem>('/admin/gallery', file, { data }),
    update: (id: string, input: GalleryItemInput) => api.patch<AdminGalleryItem>(`/admin/gallery/${id}`, input),
    remove: (id: string) => api.delete(`/admin/gallery/${id}`),
    reorder: (ids: string[]) => api.put<AdminGalleryItem[]>('/admin/gallery/order', { ids }),
  },

  pages: {
    get: (key: PageKey) => api.get<AdminPage>(`/admin/pages/${key}`),
    save: (key: PageKey, input: PageInput) => api.put<AdminPage>(`/admin/pages/${key}`, input),
  },

  faqs: {
    list: () => api.get<AdminFaq[]>('/admin/faqs'),
    create: (input: Required<Pick<FaqInput, 'question' | 'answer'>> & FaqInput) => api.post<AdminFaq>('/admin/faqs', input),
    update: (id: string, input: FaqInput) => api.patch<AdminFaq>(`/admin/faqs/${id}`, input),
    remove: (id: string) => api.delete(`/admin/faqs/${id}`),
    reorder: (ids: string[]) => api.put<AdminFaq[]>('/admin/faqs/order', { ids }),
  },

  settings: {
    get: () => api.get<AdminSettings>('/admin/settings'),
    save: (input: SettingsInput) => api.put<AdminSettings>('/admin/settings', input),
    uploadQr: (file: File) => api.upload<AdminSettings>('/admin/settings/qr', file, { method: 'PUT' }),
    removeQr: () => api.delete<AdminSettings>('/admin/settings/qr'),
  },
}
