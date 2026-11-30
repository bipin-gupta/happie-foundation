import { useMemo } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Link, useNavigate, useParams } from 'react-router'
import { useTranslation } from 'react-i18next'
import { Card } from '../../../components/ui/Card'
import { Button } from '../../../components/ui/Button'
import { TextField } from '../../../components/form/Field'
import { TranslatableField } from '../../../components/form/TranslatableField'
import { AdminPageHeader } from '../../../components/admin/AdminPageHeader'
import { QueryState } from '../../../components/admin/QueryState'
import { StatusBadge } from '../../../components/admin/StatusBadge'
import { adminApi } from '../../../services/admin/adminApi'
import { adminKeys } from '../../../services/admin/queryKeys'
import { useToast } from '../../../hooks/useToast'
import { applyServerErrors } from '../../../utils/serverErrors'
import type { AdminEvent } from '../../../types/admin'
import { createEventFormSchema, eventToFormValues, formValuesToInput, type EventFormValues } from './eventFormSchema'
import { EventImages } from './EventImages'

/** /admin/events/new and /admin/events/:id */
export default function EventEditPage() {
  const { id } = useParams()
  const event = useQuery({
    queryKey: adminKeys.events.detail(id ?? 'new'),
    queryFn: () => adminApi.events.get(id!),
    enabled: Boolean(id),
  })

  if (!id) return <EventForm event={null} />

  return (
    <QueryState isPending={event.isPending} isError={event.isError} onRetry={() => void event.refetch()}>
      {/* key: a different event gets a fresh form. Image uploads and status changes
          update the cached event but don't remount, so unsaved text edits survive. */}
      {event.data && <EventForm key={event.data.id} event={event.data} />}
    </QueryState>
  )
}

function EventForm({ event }: { event: AdminEvent | null }) {
  const { t } = useTranslation()
  const toast = useToast()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const schema = useMemo(() => createEventFormSchema(t), [t])
  const {
    register,
    handleSubmit,
    setError,
    reset,
    formState: { errors, isSubmitting, isDirty },
  } = useForm<EventFormValues>({ resolver: zodResolver(schema), defaultValues: eventToFormValues(event) })

  // Live copy of the event from the cache: image uploads and publish/unpublish update it.
  const current = useQuery({
    queryKey: adminKeys.events.detail(event?.id ?? 'new'),
    queryFn: () => adminApi.events.get(event!.id),
    enabled: false,
    initialData: event ?? undefined,
  }).data

  /** Put the server's version in the cache, then refresh list pages and dashboard counts. */
  const syncEvent = (saved: AdminEvent) => {
    queryClient.setQueryData(adminKeys.events.detail(saved.id), saved)
    void queryClient.invalidateQueries({ queryKey: adminKeys.events.lists })
    void queryClient.invalidateQueries({ queryKey: adminKeys.stats })
  }

  const save = useMutation({
    mutationFn: (values: EventFormValues) =>
      event
        ? adminApi.events.update(event.id, formValuesToInput(values))
        : adminApi.events.create(formValuesToInput(values)),
  })

  const toggleStatus = useMutation({
    mutationFn: (saved: AdminEvent) =>
      adminApi.events.setStatus(saved.id, saved.status === 'published' ? 'draft' : 'published'),
    onSuccess: (saved) => {
      syncEvent(saved)
      toast.success(t(saved.status === 'published' ? 'admin.events.published' : 'admin.events.unpublished'))
    },
    onError: () => toast.error(t('admin.common.saveError')),
  })

  const onSubmit = handleSubmit(async (values) => {
    try {
      const saved = await save.mutateAsync(values)
      syncEvent(saved)
      reset(eventToFormValues(saved))
      if (event) {
        toast.success(t('admin.events.saved'))
      } else {
        toast.success(t('admin.events.created'))
        navigate(`/admin/events/${saved.id}`, { replace: true })
      }
    } catch (error) {
      if (!applyServerErrors(error, setError)) toast.error(t('admin.common.saveError'))
    }
  })

  return (
    <>
      <AdminPageHeader
        title={event ? t('admin.events.editTitle') : t('admin.events.newTitle')}
        description={current ? t('admin.events.slugLabel', { slug: current.slug }) : t('admin.events.newHint')}
        actions={
          current && (
            <div className="flex items-center gap-3">
              <StatusBadge status={current.status} />
              <Button
                variant="secondary"
                size="sm"
                disabled={toggleStatus.isPending || isDirty}
                title={isDirty ? t('admin.events.saveFirst') : undefined}
                onClick={() => toggleStatus.mutate(current)}
              >
                {t(current.status === 'published' ? 'admin.events.unpublish' : 'admin.events.publish')}
              </Button>
            </div>
          )
        }
      />

      <div className="grid gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <Card>
          <form className="space-y-5" onSubmit={onSubmit} noValidate>
            <TranslatableField name="title" label={t('admin.events.fields.title')} register={register} errors={errors} />
            <TranslatableField
              name="description"
              label={t('admin.events.fields.description')}
              register={register}
              errors={errors}
              multiline
              rows={6}
            />
            <div className="grid gap-4 sm:grid-cols-2">
              <TextField
                id="event-startsAt"
                type="datetime-local"
                label={t('admin.events.fields.startsAt')}
                hint={t('admin.events.timezoneHint')}
                error={errors.startsAt?.message}
                {...register('startsAt')}
              />
              <TextField
                id="event-endsAt"
                type="datetime-local"
                label={t('admin.events.fields.endsAt')}
                error={errors.endsAt?.message}
                {...register('endsAt')}
              />
            </div>
            <TranslatableField
              name="location"
              label={t('admin.events.fields.location')}
              register={register}
              errors={errors}
            />
            <div className="flex flex-wrap gap-3">
              <Button type="submit" disabled={isSubmitting}>
                {isSubmitting ? t('admin.common.saving') : event ? t('admin.common.save') : t('admin.events.create')}
              </Button>
              <Link to="/admin/events" className="self-center text-sm text-ink-muted hover:underline">
                {t('admin.events.backToList')}
              </Link>
            </div>
          </form>
        </Card>

        <Card>
          {current ? (
            <EventImages event={current} onChange={syncEvent} />
          ) : (
            <p className="text-sm text-ink-muted">{t('admin.events.imagesAfterCreate')}</p>
          )}
        </Card>
      </div>
    </>
  )
}
