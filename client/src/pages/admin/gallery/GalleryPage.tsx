import { useMemo, useRef, useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { Card } from '../../../components/ui/Card'
import { Button } from '../../../components/ui/Button'
import { SelectField, TextField } from '../../../components/form/Field'
import { TranslatableField } from '../../../components/form/TranslatableField'
import { AdminPageHeader } from '../../../components/admin/AdminPageHeader'
import { QueryState } from '../../../components/admin/QueryState'
import { StatusBadge } from '../../../components/admin/StatusBadge'
import { ReorderButtons } from '../../../components/admin/ReorderButtons'
import { moveItem } from '../../../utils/moveItem'
import { adminApi } from '../../../services/admin/adminApi'
import { adminKeys } from '../../../services/admin/queryKeys'
import { useToast } from '../../../hooks/useToast'
import { useConfirm } from '../../../hooks/useConfirm'
import { IMAGE_ACCEPT_ATTR, imageFileProblem } from '../../../utils/files'
import { translationsSchema } from '../../../utils/translationSchema'
import { applyServerErrors } from '../../../utils/serverErrors'
import type { AdminEvent, AdminGalleryItem } from '../../../types/admin'

export default function GalleryPage() {
  const { t } = useTranslation()
  const toast = useToast()
  const confirm = useConfirm()
  const queryClient = useQueryClient()
  const inputRef = useRef<HTMLInputElement>(null)
  const [uploading, setUploading] = useState<{ done: number; total: number } | null>(null)
  const [editingId, setEditingId] = useState<string | null>(null)

  const gallery = useQuery({ queryKey: adminKeys.gallery, queryFn: adminApi.gallery.list })
  // For the "linked event" picker.
  const events = useQuery({
    queryKey: adminKeys.events.list({ page: 0 }),
    queryFn: adminApi.events.options,
  })

  const refresh = () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: adminKeys.gallery }),
      queryClient.invalidateQueries({ queryKey: adminKeys.stats }),
    ])

  async function uploadFiles(files: FileList | null) {
    if (!files?.length) return
    const list = Array.from(files)
    let failed = 0
    setUploading({ done: 0, total: list.length })
    // One request per file, in order: a bad file doesn't stop the rest.
    for (const [index, file] of list.entries()) {
      try {
        if (imageFileProblem(file)) throw new Error('invalid file')
        await adminApi.gallery.upload(file)
      } catch {
        failed++
      }
      setUploading({ done: index + 1, total: list.length })
    }
    setUploading(null)
    if (inputRef.current) inputRef.current.value = ''
    await refresh()
    if (failed) toast.error(t('admin.upload.someFailed', { count: failed }))
    else toast.success(t('admin.upload.done', { count: list.length }))
  }

  // Optimistic reorder: move it in the cache straight away, roll back if the server refuses.
  const reorder = useMutation({
    mutationFn: (items: AdminGalleryItem[]) => adminApi.gallery.reorder(items.map((i) => i.id)),
    onMutate: async (items) => {
      await queryClient.cancelQueries({ queryKey: adminKeys.gallery })
      const previous = queryClient.getQueryData<AdminGalleryItem[]>(adminKeys.gallery)
      queryClient.setQueryData(adminKeys.gallery, items)
      return { previous }
    },
    onError: (_error, _items, context) => {
      if (context?.previous) queryClient.setQueryData(adminKeys.gallery, context.previous)
      toast.error(t('admin.common.saveError'))
    },
    onSuccess: (items) => queryClient.setQueryData(adminKeys.gallery, items),
  })

  const remove = useMutation({
    mutationFn: (item: AdminGalleryItem) => adminApi.gallery.remove(item.id),
    onSuccess: async () => {
      await refresh()
      toast.success(t('admin.gallery.deleted'))
    },
    onError: () => toast.error(t('admin.common.deleteError')),
  })

  async function handleDelete(item: AdminGalleryItem) {
    const ok = await confirm({
      title: t('admin.gallery.deleteTitle'),
      message: t('admin.gallery.deleteMessage', { title: item.title.en }),
      confirmLabel: t('admin.common.delete'),
      tone: 'danger',
    })
    if (ok) remove.mutate(item)
  }

  const items = gallery.data ?? []

  return (
    <>
      <AdminPageHeader
        title={t('admin.gallery.title')}
        description={t('admin.gallery.intro')}
        actions={
          <>
            <input
              ref={inputRef}
              type="file"
              multiple
              accept={IMAGE_ACCEPT_ATTR}
              className="sr-only"
              aria-label={t('admin.gallery.upload')}
              onChange={(e) => void uploadFiles(e.target.files)}
            />
            <Button disabled={uploading !== null} onClick={() => inputRef.current?.click()}>
              {uploading
                ? t('admin.gallery.uploadingProgress', { done: uploading.done, total: uploading.total })
                : t('admin.gallery.upload')}
            </Button>
          </>
        }
      />

      <QueryState isPending={gallery.isPending} isError={gallery.isError} onRetry={() => void gallery.refetch()}>
        {items.length === 0 ? (
          <Card>
            <p className="text-sm text-ink-muted">{t('admin.gallery.empty')}</p>
          </Card>
        ) : (
          <ul className="space-y-3">
            {items.map((item, index) => (
              <li key={item.id}>
                <Card className="p-4">
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
                    <img
                      src={item.image.url}
                      alt={item.title.en}
                      className="aspect-[4/3] w-full shrink-0 rounded-md object-cover sm:w-28"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-medium break-words text-ink">{item.title.en}</span>
                        <StatusBadge status={item.status} />
                      </div>
                      {item.category && <p className="mt-1 text-sm text-ink-muted">{item.category}</p>}
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <ReorderButtons
                        label={item.title.en}
                        index={index}
                        count={items.length}
                        disabled={reorder.isPending}
                        onMove={(from, to) => reorder.mutate(moveItem(items, from, to))}
                      />
                      <Button
                        variant="secondary"
                        size="sm"
                        aria-expanded={editingId === item.id}
                        onClick={() => setEditingId(editingId === item.id ? null : item.id)}
                      >
                        {t('admin.common.edit')}
                      </Button>
                      <Button variant="ghost" size="sm" className="text-red-700" onClick={() => void handleDelete(item)}>
                        {t('admin.common.delete')}
                      </Button>
                    </div>
                  </div>
                  {editingId === item.id && (
                    <GalleryItemForm
                      item={item}
                      events={events.data?.items ?? []}
                      onDone={() => setEditingId(null)}
                    />
                  )}
                </Card>
              </li>
            ))}
          </ul>
        )}
      </QueryState>
    </>
  )
}

function GalleryItemForm({ item, events, onDone }: { item: AdminGalleryItem; events: AdminEvent[]; onDone: () => void }) {
  const { t } = useTranslation()
  const toast = useToast()
  const queryClient = useQueryClient()
  const schema = useMemo(
    () =>
      z.object({
        title: translationsSchema(t, 200),
        category: z.string().trim().max(50, t('admin.validation.tooLong', { max: 50 })),
        eventId: z.string(),
        status: z.enum(['draft', 'published']),
      }),
    [t],
  )
  type Values = z.output<typeof schema>
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: { title: item.title, category: item.category ?? '', eventId: item.eventId ?? '', status: item.status },
  })

  const onSubmit = handleSubmit(async (values) => {
    try {
      const saved = await adminApi.gallery.update(item.id, {
        title: values.title,
        category: values.category || null,
        eventId: values.eventId || null,
        status: values.status,
      })
      queryClient.setQueryData<AdminGalleryItem[]>(adminKeys.gallery, (list) =>
        list?.map((i) => (i.id === saved.id ? saved : i)),
      )
      void queryClient.invalidateQueries({ queryKey: adminKeys.stats })
      toast.success(t('admin.gallery.saved'))
      onDone()
    } catch (error) {
      if (!applyServerErrors(error, setError)) toast.error(t('admin.common.saveError'))
    }
  })

  const id = `gallery-${item.id}`
  return (
    <form className="mt-4 space-y-4 border-t border-line pt-4" onSubmit={onSubmit} noValidate>
      <TranslatableField name="title" label={t('admin.gallery.fields.title')} register={register} errors={errors} />
      <div className="grid gap-4 sm:grid-cols-3">
        <TextField id={`${id}-category`} label={t('admin.gallery.fields.category')} error={errors.category?.message} {...register('category')} />
        <SelectField id={`${id}-event`} label={t('admin.gallery.fields.event')} {...register('eventId')}>
          <option value="">{t('admin.gallery.noEvent')}</option>
          {events.map((event) => (
            <option key={event.id} value={event.id}>
              {event.title.en}
            </option>
          ))}
        </SelectField>
        <SelectField id={`${id}-status`} label={t('admin.common.status')} {...register('status')}>
          <option value="published">{t('admin.status.published')}</option>
          <option value="draft">{t('admin.status.draft')}</option>
        </SelectField>
      </div>
      <div className="flex gap-2">
        <Button type="submit" size="sm" disabled={isSubmitting}>
          {isSubmitting ? t('admin.common.saving') : t('admin.common.save')}
        </Button>
        <Button variant="ghost" size="sm" onClick={onDone}>
          {t('admin.common.cancel')}
        </Button>
      </div>
    </form>
  )
}
