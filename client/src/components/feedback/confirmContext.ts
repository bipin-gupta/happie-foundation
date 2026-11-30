import { createContext } from 'react'

export interface ConfirmOptions {
  title: string
  message: string
  confirmLabel: string
  /** "danger" styles the confirm button red (deletes). */
  tone?: 'danger' | 'default'
}

/** Resolves true when confirmed, false when cancelled or dismissed. */
export type ConfirmFn = (options: ConfirmOptions) => Promise<boolean>

export const ConfirmContext = createContext<ConfirmFn | null>(null)
