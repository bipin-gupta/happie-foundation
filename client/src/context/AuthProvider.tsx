import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import * as authService from '../services/auth'
import { UNAUTHORIZED_EVENT } from '../lib/queryClient'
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
  const queryClient = useQueryClient()

  // Any 401 from an admin request (e.g. the 8h session ended) signs the UI out.
  useEffect(() => {
    const onUnauthorized = () => setState({ status: 'unauthenticated', admin: null })
    window.addEventListener(UNAUTHORIZED_EVENT, onUnauthorized)
    return () => window.removeEventListener(UNAUTHORIZED_EVENT, onUnauthorized)
  }, [])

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
      // Even if the request fails, forget the admin locally and drop cached
      // admin data (donor details etc. shouldn't linger in memory).
      setState({ status: 'unauthenticated', admin: null })
      queryClient.removeQueries({ queryKey: ['admin'] })
    }
  }, [queryClient])

  const value = useMemo<AuthContextValue>(() => ({ ...state, login, logout }), [state, login, logout])

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
