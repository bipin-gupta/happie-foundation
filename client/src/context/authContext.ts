import { createContext } from 'react'
import type { AdminUser } from '../types/api'

export type AuthStatus = 'loading' | 'authenticated' | 'unauthenticated'

export interface AuthContextValue {
  status: AuthStatus
  admin: AdminUser | null
  login: (email: string, password: string) => Promise<AdminUser>
  logout: () => Promise<void>
}

export const AuthContext = createContext<AuthContextValue | null>(null)
