import { cn } from '../ui/cn'

export function inputClass(hasError: boolean, extra?: string): string {
  return cn(
    'mt-1 block w-full rounded-lg border bg-surface px-3 py-2 text-sm focus:border-brand-600 focus:outline-none',
    hasError ? 'border-red-500' : 'border-line',
    extra,
  )
}
