import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router'
import { useTranslation } from 'react-i18next'
import { Card } from '../../components/ui/Card'
import { AdminPageHeader } from '../../components/admin/AdminPageHeader'
import { QueryState } from '../../components/admin/QueryState'
import { adminApi } from '../../services/admin/adminApi'
import { adminKeys } from '../../services/admin/queryKeys'

function StatCard({ label, value, detail, to }: { label: string; value: number; detail?: string; to: string }) {
  return (
    <Card className="p-5">
      <Link to={to} className="block hover:text-brand-700">
        <p className="text-sm text-ink-muted">{label}</p>
        <p className="mt-1 text-3xl font-bold text-ink">{value}</p>
        {detail && <p className="mt-1 text-xs text-ink-muted">{detail}</p>}
      </Link>
    </Card>
  )
}

export default function DashboardPage() {
  const { t } = useTranslation()
  const stats = useQuery({ queryKey: adminKeys.stats, queryFn: adminApi.stats })

  return (
    <>
      <AdminPageHeader title={t('admin.dashboard.title')} description={t('admin.dashboard.intro')} />
      <QueryState isPending={stats.isPending} isError={stats.isError} onRetry={() => void stats.refetch()}>
        {stats.data && (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <StatCard
              label={t('admin.dashboard.events')}
              value={stats.data.events.total}
              detail={t('admin.dashboard.eventsDetail', stats.data.events)}
              to="/admin/events"
            />
            <StatCard
              label={t('admin.dashboard.gallery')}
              value={stats.data.gallery.total}
              detail={t('admin.dashboard.publishedCount', { count: stats.data.gallery.published })}
              to="/admin/gallery"
            />
            <StatCard
              label={t('admin.dashboard.faqs')}
              value={stats.data.faqs.total}
              detail={t('admin.dashboard.publishedCount', { count: stats.data.faqs.published })}
              to="/admin/faqs"
            />
          </div>
        )}
      </QueryState>
    </>
  )
}
