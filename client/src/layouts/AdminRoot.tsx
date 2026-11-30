import { Outlet } from 'react-router'
import { AuthProvider } from '../context/AuthProvider'

/** Wraps only /admin/*, so public visitors never trigger an /auth/me request. */
export function AdminRoot() {
  return (
    <AuthProvider>
      <Outlet />
    </AuthProvider>
  )
}
