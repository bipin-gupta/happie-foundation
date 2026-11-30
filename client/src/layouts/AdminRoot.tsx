import { Outlet } from 'react-router'
import { AuthProvider } from '../context/AuthProvider'
import { ToastProvider } from '../components/feedback/ToastProvider'
import { ConfirmProvider } from '../components/feedback/ConfirmProvider'

/** Wraps only /admin/*, so public visitors never trigger an /auth/me request. */
export function AdminRoot() {
  return (
    <AuthProvider>
      <ToastProvider>
        <ConfirmProvider>
          <Outlet />
        </ConfirmProvider>
      </ToastProvider>
    </AuthProvider>
  )
}
