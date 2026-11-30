import type { AdminUser } from '../types/api'
import { api } from './api'

export function login(email: string, password: string): Promise<AdminUser> {
  return api.post<AdminUser>('/auth/login', { email, password })
}

export function logout(): Promise<void> {
  return api.post<void>('/auth/logout')
}

/** Resolves with the admin for a valid session; rejects (401) otherwise. */
export function getCurrentAdmin(signal?: AbortSignal): Promise<AdminUser> {
  return api.get<AdminUser>('/auth/me', { signal })
}
