import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import * as authService from '../services/auth'
import type { AdminUser } from '../types/api'
import { AuthContext, type AuthContextValue, type AuthStatus } from './authContext'

interface AuthState {
  status: AuthStatus
  admin: AdminUser | null
}

/**
 * Admin auth state. The session lives in an HTTP-only cookie the browser
 * sends automatically; this only asks the server who is signed in.
 */
export function AuthProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AuthState>({ status: 'loading', admin: null })

  useEffect(() => {
    const controller = new AbortController()
    authService
      .getCurrentAdmin(controller.signal)
      .then((admin) => setState({ status: 'authenticated', admin }))
      .catch(() => {
        if (!controller.signal.aborted) setState({ status: 'unauthenticated', admin: null })
      })
    return () => controller.abort()
  }, [])

  const login = useCallback(async (email: string, password: string) => {
    const admin = await authService.login(email, password)
    setState({ status: 'authenticated', admin })
    return admin
  }, [])

  const logout = useCallback(async () => {
    try {
      await authService.logout()
    } finally {
      // Even if the request fails, forget the admin locally.
      setState({ status: 'unauthenticated', admin: null })
    }
  }, [])

  const value = useMemo<AuthContextValue>(() => ({ ...state, login, logout }), [state, login, logout])

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
