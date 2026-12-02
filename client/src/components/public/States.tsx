import { useTranslation } from 'react-i18next'
import { Button } from '../ui/Button'
import { cn } from '../ui/cn'

/** Grey placeholder blocks while content loads. Hidden from screen readers; the wrapper announces loading. */
export function Skeleton({ className }: { className?: string }) {
  return <div aria-hidden="true" className={cn('animate-pulse rounded-md bg-slate-200/80', className)} />
}

export function LoadingRegion({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div role="status" aria-label={label} aria-busy="true">
      {children}
    </div>
  )
}

export function EventCardSkeleton() {
  return (
    <div className="overflow-hidden rounded-xl border border-line bg-surface">
      <Skeleton className="aspect-[4/3] w-full rounded-none" />
      <div className="space-y-2 p-4">
        <Skeleton className="h-4 w-1/3" />
        <Skeleton className="h-5 w-3/4" />
        <Skeleton className="h-4 w-1/2" />
      </div>
    </div>
  )
}

export function TextSkeleton({ lines = 4 }: { lines?: number }) {
  return (
    <div className="space-y-3">
      {Array.from({ length: lines }, (_, i) => (
        <Skeleton key={i} className={cn('h-4', i === lines - 1 ? 'w-2/3' : 'w-full')} />
      ))}
    </div>
  )
}

export function EmptyState({ message }: { message: string }) {
  return <p className="rounded-xl border border-dashed border-line bg-surface-muted p-8 text-center text-ink-muted">{message}</p>
}

export function ErrorState({ onRetry, message }: { onRetry: () => void; message?: string }) {
  const { t } = useTranslation()
  return (
    <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-6 text-center text-red-800">
      <p>{message ?? t('public.loadError')}</p>
      <Button variant="secondary" size="sm" className="mt-3" onClick={onRetry}>
        {t('public.retry')}
      </Button>
    </div>
  )
}
