import type { ComponentType } from 'react'
import { Navigate, type RouteObject } from 'react-router'
import { PublicLayout } from './layouts/PublicLayout'
import HomePage from './pages/HomePage'
import AboutPage from './pages/AboutPage'
import EventsPage from './pages/EventsPage'
import EventDetailPage from './pages/EventDetailPage'
import DonatePage from './pages/DonatePage'
import VolunteerPage from './pages/VolunteerPage'
import GalleryPage from './pages/GalleryPage'
import ContactPage from './pages/ContactPage'
import PrivacyPage from './pages/PrivacyPage'
import NotFoundPage from './pages/NotFoundPage'

/**
 * Admin screens are code-split: each loads on first visit, so public visitors
 * never download the admin UI or its form libraries.
 */
const lazyDefault = (load: () => Promise<{ default: ComponentType }>) => async () => ({
  Component: (await load()).default,
})

/** Shared by the browser router (App) and the memory router in tests. */
export const routes: RouteObject[] = [
  {
    element: <PublicLayout />,
    children: [
      { index: true, element: <HomePage /> },
      { path: 'about', element: <AboutPage /> },
      { path: 'events', element: <EventsPage /> },
      { path: 'events/:slug', element: <EventDetailPage /> },
      { path: 'donate', element: <DonatePage /> },
      { path: 'volunteer', element: <VolunteerPage /> },
      { path: 'gallery', element: <GalleryPage /> },
      { path: 'contact', element: <ContactPage /> },
      { path: 'privacy', element: <PrivacyPage /> },
      { path: '*', element: <NotFoundPage /> },
    ],
  },
  {
    path: 'admin',
    lazy: async () => ({ Component: (await import('./layouts/AdminRoot')).AdminRoot }),
    children: [
      { path: 'login', lazy: lazyDefault(() => import('./pages/admin/LoginPage')) },
      {
        lazy: async () => ({ Component: (await import('./components/ProtectedRoute')).ProtectedRoute }),
        children: [
          {
            lazy: async () => ({ Component: (await import('./layouts/AdminLayout')).AdminLayout }),
            children: [
              { index: true, lazy: lazyDefault(() => import('./pages/admin/DashboardPage')) },
              { path: 'events', lazy: lazyDefault(() => import('./pages/admin/events/EventsListPage')) },
              { path: 'events/new', lazy: lazyDefault(() => import('./pages/admin/events/EventEditPage')) },
              { path: 'events/:id', lazy: lazyDefault(() => import('./pages/admin/events/EventEditPage')) },
              { path: 'gallery', lazy: lazyDefault(() => import('./pages/admin/gallery/GalleryPage')) },
              { path: 'pages', element: <Navigate to="/admin/pages/home" replace /> },
              { path: 'pages/:key', lazy: lazyDefault(() => import('./pages/admin/pages/PagesEditorPage')) },
              { path: 'faqs', lazy: lazyDefault(() => import('./pages/admin/faqs/FaqsPage')) },
              { path: 'settings', lazy: lazyDefault(() => import('./pages/admin/settings/SettingsPage')) },
            ],
          },
        ],
      },
    ],
  },
]
