import type { FieldValues, Path, UseFormSetError } from 'react-hook-form'
import { ApiError } from '../services/api'

/**
 * Copies the server's per-field validation messages onto form fields.
 * Returns true if at least one field error was applied.
 */
export function applyServerErrors<T extends FieldValues>(error: unknown, setError: UseFormSetError<T>): boolean {
  if (!(error instanceof ApiError) || error.code !== 'VALIDATION_ERROR') return false
  let applied = false
  for (const issue of error.details) {
    if (issue.path) {
      setError(issue.path as Path<T>, { type: 'server', message: issue.message })
      applied = true
    }
  }
  return applied
}
