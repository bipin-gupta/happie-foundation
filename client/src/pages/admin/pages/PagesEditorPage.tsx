import { useMemo } from 'react'
import { useFieldArray, useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { NavLink, Navigate, useParams } from 'react-router'
import { useTranslation } from 'react-i18next'
import { Card } from '../../../components/ui/Card'
import { Button } from '../../../components/ui/Button'
import { cn } from '../../../components/ui/cn'
import { SelectField, TextField } from '../../../components/form/Field'
import { TranslatableField } from '../../../components/form/TranslatableField'
import { AdminPageHeader } from '../../../components/admin/AdminPageHeader'
import { QueryState } from '../../../components/admin/QueryState'
import { ReorderButtons } from '../../../components/admin/ReorderButtons'
import { adminApi } from '../../../services/admin/adminApi'
import { adminKeys } from '../../../services/admin/queryKeys'
import { useToast } from '../../../hooks/useToast'
import { EMPTY_TRANSLATIONS, translationsSchema } from '../../../utils/translationSchema'
import { applyServerErrors } from '../../../utils/serverErrors'
import { PAGE_KEYS, type AdminPage, type PageKey } from '../../../types/admin'

function isPageKey(value: string | undefined): value is PageKey {
  return PAGE_KEYS.includes(value as PageKey)
}

/** /admin/pages/:key, with tabs for home, about and privacy. */
export default function PagesEditorPage() {
  const { t } = useTranslation()
  const { key } = useParams()
  const valid = isPageKey(key)
  const page = useQuery({
    queryKey: adminKeys.pages.detail(valid ? key : 'home'),
    queryFn: () => adminApi.pages.get(key as PageKey),
    enabled: valid,
  })

  if (!valid) return <Navigate to="/admin/pages/home" replace />

  return (
    <>
      <AdminPageHeader title={t('admin.pages.title')} description={t('admin.pages.intro')} />
      <nav aria-label={t('admin.pages.tabsLabel')} className="mb-4 flex flex-wrap gap-2">
        {PAGE_KEYS.map((pageKey) => (
          <NavLink
            key={pageKey}
            to={`/admin/pages/${pageKey}`}
            className={({ isActive }) =>
              cn(
                'rounded-full border px-3 py-1 text-sm',
                isActive ? 'border-brand-600 bg-brand-50 text-brand-700' : 'border-line text-ink-muted',
              )
            }
          >
            {t(`admin.pages.names.${pageKey}`)}
          </NavLink>
        ))}
      </nav>
      <QueryState isPending={page.isPending} isError={page.isError} onRetry={() => void page.refetch()}>
        {page.data && <PageForm key={page.data.key} page={page.data} />}
      </QueryState>
    </>
  )
}

function PageForm({ page }: { page: AdminPage }) {
  const { t } = useTranslation()
  const toast = useToast()
  const queryClient = useQueryClient()
  const schema = useMemo(
    () =>
      z.object({
        status: z.enum(['draft', 'published']),
        sections: z
          .array(
            z.object({
              key: z
                .string()
                .trim()
                .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, t('admin.pages.errors.key'))
                .max(50),
              heading: translationsSchema(t, 200),
              body: translationsSchema(t, 20_000),
            }),
          )
          .max(30)
          .superRefine((sections, ctx) => {
            const seen = new Set<string>()
            sections.forEach((section, index) => {
              if (seen.has(section.key)) {
                ctx.addIssue({ code: 'custom', path: [index, 'key'], message: t('admin.pages.errors.duplicateKey') })
              }
              seen.add(section.key)
            })
          }),
      }),
    [t],
  )
  type Values = z.output<typeof schema>

  const {
    register,
    control,
    handleSubmit,
    setError,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: { status: page.status, sections: page.sections },
  })
  const { fields, append, remove, move } = useFieldArray({ control, name: 'sections' })

  const save = useMutation({
    mutationFn: (values: Values) => adminApi.pages.save(page.key, values),
    onSuccess: (saved) => {
      queryClient.setQueryData(adminKeys.pages.detail(saved.key), saved)
      void queryClient.invalidateQueries({ queryKey: adminKeys.pages.list })
      reset({ status: saved.status, sections: saved.sections })
      toast.success(t('admin.pages.saved'))
    },
  })

  const onSubmit = handleSubmit(async (values) => {
    try {
      await save.mutateAsync(values)
    } catch (error) {
      if (!applyServerErrors(error, setError)) toast.error(t('admin.common.saveError'))
    }
  })

  const nextKey = () => {
    let n = fields.length + 1
    while (fields.some((f) => f.key === `section-${n}`)) n++
    return `section-${n}`
  }

  return (
    <form className="space-y-4" onSubmit={onSubmit} noValidate>
      {fields.length === 0 && (
        <Card>
          <p className="text-sm text-ink-muted">{t('admin.pages.noSections')}</p>
        </Card>
      )}
      {fields.map((field, index) => (
        <Card key={field.id} className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-semibold text-ink">{t('admin.pages.sectionN', { n: index + 1 })}</h2>
            <div className="flex items-center gap-2">
              <ReorderButtons
                label={t('admin.pages.sectionN', { n: index + 1 })}
                index={index}
                count={fields.length}
                onMove={move}
              />
              <Button variant="ghost" size="sm" className="text-red-700" onClick={() => remove(index)}>
                {t('admin.pages.removeSection')}
              </Button>
            </div>
          </div>
          <TextField
            id={`section-${index}-key`}
            label={t('admin.pages.fields.key')}
            hint={t('admin.pages.keyHint')}
            error={errors.sections?.[index]?.key?.message}
            {...register(`sections.${index}.key`)}
          />
          <TranslatableField
            name={`sections.${index}.heading`}
            label={t('admin.pages.fields.heading')}
            register={register}
            errors={errors}
          />
          <TranslatableField
            name={`sections.${index}.body`}
            label={t('admin.pages.fields.body')}
            hint={t('admin.pages.bodyHint')}
            register={register}
            errors={errors}
            multiline
            rows={8}
          />
        </Card>
      ))}

      <Card className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <Button
          variant="secondary"
          disabled={fields.length >= 30}
          onClick={() => append({ key: nextKey(), heading: EMPTY_TRANSLATIONS, body: EMPTY_TRANSLATIONS })}
        >
          {t('admin.pages.addSection')}
        </Button>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
          <div className="sm:w-44">
            <SelectField id="page-status" label={t('admin.common.status')} {...register('status')}>
              <option value="draft">{t('admin.status.draft')}</option>
              <option value="published">{t('admin.status.published')}</option>
            </SelectField>
          </div>
          <Button type="submit" disabled={isSubmitting}>
            {isSubmitting ? t('admin.common.saving') : t('admin.pages.save')}
          </Button>
        </div>
      </Card>
    </form>
  )
}
