import { Navigate, Outlet, useLocation } from 'react-router'
import { useTranslation } from 'react-i18next'
import { useAuth } from '../hooks/useAuth'
import { Spinner } from './Spinner'

/**
 * Gate for admin pages. This is a UX convenience only: real protection is
 * the server's requireAdmin check on every admin API request.
 */
export function ProtectedRoute() {
  const { t } = useTranslation()
  const { status } = useAuth()
  const location = useLocation()

  if (status === 'loading') return <Spinner label={t('admin.auth.checking')} />
  if (status === 'unauthenticated') {
    return <Navigate to="/admin/login" replace state={{ from: location.pathname + location.search }} />
  }
  return <Outlet />
}
