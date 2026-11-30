import { useTranslation } from 'react-i18next'
import type { ContentStatus } from '../../types/admin'
import { cn } from '../ui/cn'

export function StatusBadge({ status }: { status: ContentStatus }) {
  const { t } = useTranslation()
  return (
    <span
      className={cn(
        'inline-flex rounded-full px-2 py-0.5 text-xs font-medium',
        status === 'published' ? 'bg-green-100 text-green-800' : 'bg-slate-100 text-slate-700',
      )}
    >
      {t(status === 'published' ? 'admin.status.published' : 'admin.status.draft')}
    </span>
  )
}
