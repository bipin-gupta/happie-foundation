import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Link } from 'react-router'
import { useTranslation } from 'react-i18next'
import { Card } from '../../../components/ui/Card'
import { Button, ButtonLink } from '../../../components/ui/Button'
import { cn } from '../../../components/ui/cn'
import { AdminPageHeader } from '../../../components/admin/AdminPageHeader'
import { QueryState } from '../../../components/admin/QueryState'
import { StatusBadge } from '../../../components/admin/StatusBadge'
import { adminApi } from '../../../services/admin/adminApi'
import { adminKeys } from '../../../services/admin/queryKeys'
import { useToast } from '../../../hooks/useToast'
import { useConfirm } from '../../../hooks/useConfirm'
import { formatDateTimeIST } from '../../../utils/dates'
import type { AdminEvent, ContentStatus } from '../../../types/admin'

const FILTERS = [
  { value: undefined, key: 'admin.events.filterAll' },
  { value: 'draft', key: 'admin.events.filterDraft' },
  { value: 'published', key: 'admin.events.filterPublished' },
] as const satisfies ReadonlyArray<{ value: ContentStatus | undefined; key: string }>

export default function EventsListPage() {
  const { t } = useTranslation()
  const toast = useToast()
  const confirm = useConfirm()
  const queryClient = useQueryClient()
  const [status, setStatus] = useState<ContentStatus | undefined>(undefined)
  const [page, setPage] = useState(1)

  const events = useQuery({
    queryKey: adminKeys.events.list({ status, page }),
    queryFn: () => adminApi.events.list({ status, page }),
  })

  // After a status change or delete: refresh every events list/detail and the dashboard counts.
  const refreshEvents = () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: adminKeys.events.all }),
      queryClient.invalidateQueries({ queryKey: adminKeys.stats }),
    ])

  const toggleStatus = useMutation({
    mutationFn: (event: AdminEvent) =>
      adminApi.events.setStatus(event.id, event.status === 'published' ? 'draft' : 'published'),
    onSuccess: async (event) => {
      await refreshEvents()
      toast.success(t(event.status === 'published' ? 'admin.events.published' : 'admin.events.unpublished'))
    },
    onError: () => toast.error(t('admin.common.saveError')),
  })

  const remove = useMutation({
    mutationFn: (event: AdminEvent) => adminApi.events.remove(event.id),
    onSuccess: async (_data, event) => {
      queryClient.removeQueries({ queryKey: adminKeys.events.detail(event.id) })
      await refreshEvents()
      toast.success(t('admin.events.deleted'))
    },
    onError: () => toast.error(t('admin.common.deleteError')),
  })

  async function handleDelete(event: AdminEvent) {
    const ok = await confirm({
      title: t('admin.events.deleteTitle'),
      message: t('admin.events.deleteMessage', { title: event.title.en }),
      confirmLabel: t('admin.common.delete'),
      tone: 'danger',
    })
    if (ok) remove.mutate(event)
  }

  const data = events.data

  return (
    <>
      <AdminPageHeader
        title={t('admin.events.title')}
        actions={<ButtonLink to="/admin/events/new">{t('admin.events.new')}</ButtonLink>}
      />

      <div role="group" aria-label={t('admin.events.filterLabel')} className="mb-4 flex flex-wrap gap-2">
        {FILTERS.map((filter) => (
          <button
            key={filter.key}
            type="button"
            aria-pressed={status === filter.value}
            onClick={() => {
              setStatus(filter.value)
              setPage(1)
            }}
            className={cn(
              'rounded-full border px-3 py-1 text-sm',
              status === filter.value ? 'border-brand-600 bg-brand-50 text-brand-700' : 'border-line text-ink-muted',
            )}
          >
            {t(filter.key)}
          </button>
        ))}
      </div>

      <QueryState isPending={events.isPending} isError={events.isError} onRetry={() => void events.refetch()}>
        {data && data.items.length === 0 ? (
          <Card>
            <p className="text-sm text-ink-muted">{t('admin.events.empty')}</p>
          </Card>
        ) : (
          <ul className="space-y-3">
            {data?.items.map((event) => (
              <li key={event.id}>
                <Card className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center">
                  <div className="aspect-[4/3] w-full shrink-0 overflow-hidden rounded-md bg-surface-muted sm:w-24">
                    {event.coverImage && <img src={event.coverImage.url} alt="" className="size-full object-cover" />}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <Link to={`/admin/events/${event.id}`} className="font-medium break-words text-ink hover:text-brand-700">
                        {event.title.en}
                      </Link>
                      <StatusBadge status={event.status} />
                    </div>
                    <p className="mt-1 text-sm text-ink-muted">{formatDateTimeIST(event.startsAt)} IST</p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <ButtonLink to={`/admin/events/${event.id}`} variant="secondary" size="sm">
                      {t('admin.common.edit')}
                    </ButtonLink>
                    <Button
                      variant="secondary"
                      size="sm"
                      disabled={toggleStatus.isPending}
                      onClick={() => toggleStatus.mutate(event)}
                    >
                      {t(event.status === 'published' ? 'admin.events.unpublish' : 'admin.events.publish')}
                    </Button>
                    <Button variant="ghost" size="sm" onClick={() => void handleDelete(event)} className="text-red-700">
                      {t('admin.common.delete')}
                    </Button>
                  </div>
                </Card>
              </li>
            ))}
          </ul>
        )}

        {data && data.totalPages > 1 && (
          <nav aria-label={t('admin.common.pagination')} className="mt-4 flex items-center justify-between">
            <Button variant="ghost" size="sm" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>
              {t('admin.common.previous')}
            </Button>
            <span className="text-sm text-ink-muted">
              {t('admin.common.pageOf', { page: data.page, total: data.totalPages })}
            </span>
            <Button variant="ghost" size="sm" disabled={page >= data.totalPages} onClick={() => setPage((p) => p + 1)}>
              {t('admin.common.next')}
            </Button>
          </nav>
        )}
      </QueryState>
    </>
  )
}
