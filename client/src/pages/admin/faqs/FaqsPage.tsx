import { useMemo, useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { Card } from '../../../components/ui/Card'
import { Button } from '../../../components/ui/Button'
import { SelectField } from '../../../components/form/Field'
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
import { EMPTY_TRANSLATIONS, translationsSchema } from '../../../utils/translationSchema'
import { applyServerErrors } from '../../../utils/serverErrors'
import type { AdminFaq, ContentStatus } from '../../../types/admin'

export default function FaqsPage() {
  const { t } = useTranslation()
  const toast = useToast()
  const confirm = useConfirm()
  const queryClient = useQueryClient()
  const [adding, setAdding] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  const faqs = useQuery({ queryKey: adminKeys.faqs, queryFn: adminApi.faqs.list })

  const refresh = () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: adminKeys.faqs }),
      queryClient.invalidateQueries({ queryKey: adminKeys.stats }),
    ])

  // Optimistic, like the gallery: reorder in the cache immediately, roll back on error.
  const reorder = useMutation({
    mutationFn: (items: AdminFaq[]) => adminApi.faqs.reorder(items.map((f) => f.id)),
    onMutate: async (items) => {
      await queryClient.cancelQueries({ queryKey: adminKeys.faqs })
      const previous = queryClient.getQueryData<AdminFaq[]>(adminKeys.faqs)
      queryClient.setQueryData(adminKeys.faqs, items)
      return { previous }
    },
    onError: (_e, _items, context) => {
      if (context?.previous) queryClient.setQueryData(adminKeys.faqs, context.previous)
      toast.error(t('admin.common.saveError'))
    },
    onSuccess: (items) => queryClient.setQueryData(adminKeys.faqs, items),
  })

  const toggleStatus = useMutation({
    mutationFn: (faq: AdminFaq) =>
      adminApi.faqs.update(faq.id, { status: faq.status === 'published' ? 'draft' : 'published' }),
    onSuccess: async () => {
      await refresh()
      toast.success(t('admin.faqs.saved'))
    },
    onError: () => toast.error(t('admin.common.saveError')),
  })

  const remove = useMutation({
    mutationFn: (faq: AdminFaq) => adminApi.faqs.remove(faq.id),
    onSuccess: async () => {
      await refresh()
      toast.success(t('admin.faqs.deleted'))
    },
    onError: () => toast.error(t('admin.common.deleteError')),
  })

  async function handleDelete(faq: AdminFaq) {
    const ok = await confirm({
      title: t('admin.faqs.deleteTitle'),
      message: t('admin.faqs.deleteMessage', { question: faq.question.en }),
      confirmLabel: t('admin.common.delete'),
      tone: 'danger',
    })
    if (ok) remove.mutate(faq)
  }

  const items = faqs.data ?? []

  return (
    <>
      <AdminPageHeader
        title={t('admin.faqs.title')}
        actions={
          !adding && <Button onClick={() => setAdding(true)}>{t('admin.faqs.new')}</Button>
        }
      />

      {adding && (
        <Card className="mb-4">
          <h2 className="mb-4 font-semibold text-ink">{t('admin.faqs.new')}</h2>
          <FaqForm faq={null} onDone={() => setAdding(false)} />
        </Card>
      )}

      <QueryState isPending={faqs.isPending} isError={faqs.isError} onRetry={() => void faqs.refetch()}>
        {items.length === 0 ? (
          <Card>
            <p className="text-sm text-ink-muted">{t('admin.faqs.empty')}</p>
          </Card>
        ) : (
          <ul className="space-y-3">
            {items.map((faq, index) => (
              <li key={faq.id}>
                <Card className="p-4">
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-start">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-medium break-words text-ink">{faq.question.en}</span>
                        <StatusBadge status={faq.status} />
                      </div>
                      <p className="mt-1 line-clamp-2 text-sm text-ink-muted">{faq.answer.en}</p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <ReorderButtons
                        label={faq.question.en}
                        index={index}
                        count={items.length}
                        disabled={reorder.isPending}
                        onMove={(from, to) => reorder.mutate(moveItem(items, from, to))}
                      />
                      <Button variant="secondary" size="sm" disabled={toggleStatus.isPending} onClick={() => toggleStatus.mutate(faq)}>
                        {t(faq.status === 'published' ? 'admin.events.unpublish' : 'admin.events.publish')}
                      </Button>
                      <Button
                        variant="secondary"
                        size="sm"
                        aria-expanded={editingId === faq.id}
                        onClick={() => setEditingId(editingId === faq.id ? null : faq.id)}
                      >
                        {t('admin.common.edit')}
                      </Button>
                      <Button variant="ghost" size="sm" className="text-red-700" onClick={() => void handleDelete(faq)}>
                        {t('admin.common.delete')}
                      </Button>
                    </div>
                  </div>
                  {editingId === faq.id && (
                    <div className="mt-4 border-t border-line pt-4">
                      <FaqForm faq={faq} onDone={() => setEditingId(null)} />
                    </div>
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

function FaqForm({ faq, onDone }: { faq: AdminFaq | null; onDone: () => void }) {
  const { t } = useTranslation()
  const toast = useToast()
  const queryClient = useQueryClient()
  const schema = useMemo(
    () =>
      z.object({
        question: translationsSchema(t, 300),
        answer: translationsSchema(t, 5_000),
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
    defaultValues: {
      question: faq?.question ?? EMPTY_TRANSLATIONS,
      answer: faq?.answer ?? EMPTY_TRANSLATIONS,
      status: faq?.status ?? ('draft' as ContentStatus),
    },
  })

  const onSubmit = handleSubmit(async (values) => {
    try {
      if (faq) await adminApi.faqs.update(faq.id, values)
      else await adminApi.faqs.create(values)
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: adminKeys.faqs }),
        queryClient.invalidateQueries({ queryKey: adminKeys.stats }),
      ])
      toast.success(t(faq ? 'admin.faqs.saved' : 'admin.faqs.created'))
      onDone()
    } catch (error) {
      if (!applyServerErrors(error, setError)) toast.error(t('admin.common.saveError'))
    }
  })

  const id = faq ? `faq-${faq.id}` : 'faq-new'
  return (
    <form className="space-y-4" onSubmit={onSubmit} noValidate aria-label={faq ? t('admin.faqs.editLabel') : t('admin.faqs.new')}>
      <TranslatableField name="question" label={t('admin.faqs.fields.question')} register={register} errors={errors} />
      <TranslatableField name="answer" label={t('admin.faqs.fields.answer')} register={register} errors={errors} multiline rows={4} />
      <div className="sm:w-44">
        <SelectField id={`${id}-status`} label={t('admin.common.status')} {...register('status')}>
          <option value="draft">{t('admin.status.draft')}</option>
          <option value="published">{t('admin.status.published')}</option>
        </SelectField>
      </div>
      <div className="flex gap-2">
        <Button type="submit" disabled={isSubmitting}>
          {isSubmitting ? t('admin.common.saving') : t('admin.common.save')}
        </Button>
        <Button variant="ghost" onClick={onDone}>
          {t('admin.common.cancel')}
        </Button>
      </div>
    </form>
  )
}
