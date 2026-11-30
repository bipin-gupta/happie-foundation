import { useTranslation } from 'react-i18next'
import { useApiHealth } from '../hooks/useApiHealth'
import { cn } from './ui/cn'

/** Dev-only API status pill. Callers guard it with import.meta.env.DEV. */
export function HealthBadge() {
  const { t } = useTranslation()
  const health = useApiHealth()

  const text =
    health.status === 'ok'
      ? `${t('health.ok')} · ${t('health.db', { status: health.db })}`
      : t(health.status === 'checking' ? 'health.checking' : 'health.unreachable')

  return (
    <div
      role="status"
      aria-label={t('health.label')}
      className={cn(
        'fixed right-3 bottom-3 z-50 rounded-full px-3 py-1 font-mono text-xs shadow',
        health.status === 'ok' && health.db === 'connected' && 'bg-green-100 text-green-800',
        health.status === 'ok' && health.db === 'disconnected' && 'bg-amber-100 text-amber-800',
        health.status === 'unreachable' && 'bg-red-100 text-red-800',
        health.status === 'checking' && 'bg-slate-100 text-slate-700',
      )}
    >
      {text}
    </div>
  )
}
