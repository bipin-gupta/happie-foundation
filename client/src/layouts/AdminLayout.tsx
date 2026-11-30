import { useState } from 'react'
import { Link, NavLink, Outlet, useNavigate } from 'react-router'
import { useTranslation } from 'react-i18next'
import { cn } from '../components/ui/cn'
import { Button } from '../components/ui/Button'
import { useAuth } from '../hooks/useAuth'

export function AdminLayout() {
  const { t } = useTranslation()
  const { admin, logout } = useAuth()
  const navigate = useNavigate()
  const [loggingOut, setLoggingOut] = useState(false)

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
      <aside className="border-b border-line bg-brand-800 text-white md:w-60 md:shrink-0 md:border-r md:border-b-0">
        <div className="px-4 py-4 text-lg font-bold">{t('app.name')}</div>
        <nav aria-label={t('admin.nav.label')} className="flex gap-1 px-2 pb-3 md:flex-col">
          <NavLink
            to="/admin"
            end
            className={({ isActive }) =>
              cn('rounded-md px-3 py-2 text-sm', isActive ? 'bg-white/15 font-medium' : 'hover:bg-white/10')
            }
          >
            {t('admin.nav.dashboard')}
          </NavLink>
        </nav>
      </aside>

      <div className="flex flex-1 flex-col">
        <header className="flex h-14 items-center justify-between gap-3 border-b border-line bg-surface px-4 sm:px-6">
          <span className="font-semibold">{t('admin.title')}</span>
          <div className="flex items-center gap-3">
            {admin && (
              <span className="hidden text-sm text-ink-muted sm:inline">
                {t('admin.signedInAs', { email: admin.email })}
              </span>
            )}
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
