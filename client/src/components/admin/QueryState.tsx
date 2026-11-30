import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { Button } from '../ui/Button'

interface QueryStateProps {
  isPending: boolean
  isError: boolean
  onRetry: () => void
  children: ReactNode
}

/** Loading / error-with-retry wrapper for admin screens. */
export function QueryState({ isPending, isError, onRetry, children }: QueryStateProps) {
  const { t } = useTranslation()
  if (isPending) {
    return (
      <div role="status" aria-label={t('admin.common.loading')} className="space-y-3">
        {[0, 1, 2].map((i) => (
          <div key={i} className="h-16 animate-pulse rounded-lg bg-slate-200/70" />
        ))}
      </div>
    )
  }
  if (isError) {
    return (
      <div role="alert" className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-800">
        <p>{t('admin.common.loadError')}</p>
        <Button variant="secondary" size="sm" className="mt-3" onClick={onRetry}>
          {t('admin.common.retry')}
        </Button>
      </div>
    )
  }
  return <>{children}</>
}
