import { useState } from 'react'
import { Link, NavLink, Outlet, useNavigate } from 'react-router'
import { useTranslation } from 'react-i18next'
import { cn } from '../components/ui/cn'
import { Button } from '../components/ui/Button'
import { useAuth } from '../hooks/useAuth'

const ADMIN_NAV = [
  { to: '/admin', key: 'admin.nav.dashboard', end: true },
  { to: '/admin/events', key: 'admin.nav.events', end: false },
  { to: '/admin/gallery', key: 'admin.nav.gallery', end: false },
  { to: '/admin/pages', key: 'admin.nav.pages', end: false },
  { to: '/admin/faqs', key: 'admin.nav.faqs', end: false },
  { to: '/admin/settings', key: 'admin.nav.settings', end: false },
] as const

const ADMIN_NAV_ID = 'admin-nav'

export function AdminLayout() {
  const { t } = useTranslation()
  const { admin, logout } = useAuth()
  const navigate = useNavigate()
  const [loggingOut, setLoggingOut] = useState(false)
  const [navOpen, setNavOpen] = useState(false)

  async function handleLogout() {
    setLoggingOut(true)
    try {
      await logout()
    } finally {
      navigate('/admin/login', { replace: true })
    }
  }

  return (
    <div className="flex min-h-dvh flex-col bg-surface-muted md:flex-row">
      <aside className="bg-brand-800 text-white md:w-60 md:shrink-0">
        <div className="flex items-center justify-between px-4 py-3 md:py-4">
          <span className="text-lg font-bold">{t('app.name')}</span>
          <button
            type="button"
            className="rounded-md px-3 py-1.5 text-sm hover:bg-white/10 md:hidden"
            aria-expanded={navOpen}
            aria-controls={ADMIN_NAV_ID}
            onClick={() => setNavOpen((open) => !open)}
          >
            {navOpen ? t('nav.closeMenu') : t('admin.nav.menu')}
          </button>
        </div>
        {/* Collapsible on phones, always visible from md up. */}
        <nav
          id={ADMIN_NAV_ID}
          aria-label={t('admin.nav.label')}
          className={cn('flex-col gap-1 px-2 pb-3 md:flex', navOpen ? 'flex' : 'hidden')}
        >
          {ADMIN_NAV.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              onClick={() => setNavOpen(false)}
              className={({ isActive }) =>
                cn('rounded-md px-3 py-2 text-sm', isActive ? 'bg-white/15 font-medium' : 'hover:bg-white/10')
              }
            >
              {t(item.key)}
            </NavLink>
          ))}
        </nav>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-14 items-center justify-between gap-3 border-b border-line bg-surface px-4 sm:px-6">
          <span className="truncate text-sm text-ink-muted">
            {admin && t('admin.signedInAs', { email: admin.email })}
          </span>
          <div className="flex shrink-0 items-center gap-3">
            <Link to="/" className="text-sm text-brand-700 hover:underline">
              {t('admin.viewSite')}
            </Link>
            <Button variant="secondary" size="sm" onClick={handleLogout} disabled={loggingOut}>
              {t('admin.logout')}
            </Button>
          </div>
        </header>
        <main className="flex-1 p-4 sm:p-6">
          <Outlet />
        </main>
      </div>
    </div>
  )
}
