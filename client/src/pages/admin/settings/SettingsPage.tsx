import { useMemo } from 'react'
import { useFieldArray, useForm, type Path } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { Card } from '../../../components/ui/Card'
import { Button } from '../../../components/ui/Button'
import { CheckboxField, SelectField, TextField } from '../../../components/form/Field'
import { TranslatableField } from '../../../components/form/TranslatableField'
import { AdminPageHeader } from '../../../components/admin/AdminPageHeader'
import { QueryState } from '../../../components/admin/QueryState'
import { ImageUpload } from '../../../components/admin/ImageUpload'
import { adminApi } from '../../../services/admin/adminApi'
import { adminKeys } from '../../../services/admin/queryKeys'
import { ApiError } from '../../../services/api'
import { useToast } from '../../../hooks/useToast'
import { useConfirm } from '../../../hooks/useConfirm'
import { SOCIAL_PLATFORMS, type AdminSettings } from '../../../types/admin'
import {
  createSettingsSchema,
  formValuesToSettingsInput,
  serverPathToField,
  settingsToFormValues,
  type SettingsFormValues,
} from './settingsSchema'

export default function SettingsPage() {
  const { t } = useTranslation()
  const settings = useQuery({ queryKey: adminKeys.settings, queryFn: adminApi.settings.get })
  return (
    <>
      <AdminPageHeader title={t('admin.settings.title')} description={t('admin.settings.intro')} />
      <QueryState isPending={settings.isPending} isError={settings.isError} onRetry={() => void settings.refetch()}>
        {/* Mounted once with the loaded values; QR changes update the cache but not the form. */}
        {settings.data && <SettingsForm settings={settings.data} />}
      </QueryState>
    </>
  )
}

function SectionTitle({ title, note }: { title: string; note: string }) {
  return (
    <div className="mb-4">
      <h2 className="font-semibold text-ink">{title}</h2>
      <p className="text-xs text-ink-muted">{note}</p>
    </div>
  )
}

function SettingsForm({ settings }: { settings: AdminSettings }) {
  const { t } = useTranslation()
  const toast = useToast()
  const confirm = useConfirm()
  const queryClient = useQueryClient()
  const schema = useMemo(() => createSettingsSchema(t), [t])
  const {
    register,
    control,
    handleSubmit,
    setError,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<SettingsFormValues>({ resolver: zodResolver(schema), defaultValues: settingsToFormValues(settings) })
  const social = useFieldArray({ control, name: 'socialLinks' })

  const qrImage = useQuery({
    queryKey: adminKeys.settings,
    queryFn: adminApi.settings.get,
    enabled: false,
    initialData: settings,
  }).data.qrImage

  const save = useMutation({
    mutationFn: (values: SettingsFormValues) => adminApi.settings.save(formValuesToSettingsInput(values)),
    onSuccess: (saved) => {
      queryClient.setQueryData(adminKeys.settings, saved)
      reset(settingsToFormValues(saved))
      toast.success(t('admin.settings.saved'))
    },
  })

  const onSubmit = handleSubmit(async (values) => {
    try {
      await save.mutateAsync(values)
    } catch (error) {
      if (error instanceof ApiError && error.code === 'VALIDATION_ERROR' && error.details.length) {
        for (const issue of error.details) {
          setError(serverPathToField(issue.path) as Path<SettingsFormValues>, { type: 'server', message: issue.message })
        }
      } else {
        toast.error(t('admin.common.saveError'))
      }
    }
  })

  const unusedPlatform = () =>
    SOCIAL_PLATFORMS.find((p) => !social.fields.some((f) => f.platform === p)) ?? SOCIAL_PLATFORMS[0]

  return (
    <form className="space-y-6" onSubmit={onSubmit} noValidate>
      <Card>
        <SectionTitle title={t('admin.settings.donationSection')} note={t('admin.settings.publicNote')} />
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_auto]">
          <div className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <TextField
                id="settings-upi"
                label={t('admin.settings.fields.upiId')}
                hint={t('admin.settings.upiHint')}
                autoComplete="off"
                error={errors.upiId?.message}
                {...register('upiId')}
              />
              <TextField
                id="settings-payee"
                label={t('admin.settings.fields.payeeName')}
                error={errors.payeeName?.message}
                {...register('payeeName')}
              />
            </div>
            <CheckboxField
              id="settings-fcra"
              label={t('admin.settings.fields.fcraRegistered')}
              hint={t('admin.settings.fcraHint')}
              {...register('fcraRegistered')}
            />
            <TranslatableField
              name="donationNotice"
              label={t('admin.settings.fields.donationNotice')}
              register={register}
              errors={errors}
              multiline
              rows={3}
            />
          </div>
          <div className="lg:w-56">
            <ImageUpload
              label={t('admin.settings.fields.qrImage')}
              imageUrl={qrImage?.url ?? null}
              hint={t('admin.settings.qrHint')}
              onUpload={async (file) => {
                queryClient.setQueryData(adminKeys.settings, await adminApi.settings.uploadQr(file))
                toast.success(t('admin.settings.qrSaved'))
              }}
              onRemove={async () => {
                const ok = await confirm({
                  title: t('admin.settings.removeQrTitle'),
                  message: t('admin.settings.removeQrMessage'),
                  confirmLabel: t('admin.upload.remove'),
                  tone: 'danger',
                })
                if (ok) queryClient.setQueryData(adminKeys.settings, await adminApi.settings.removeQr())
              }}
            />
          </div>
        </div>
      </Card>

      <Card>
        <SectionTitle title={t('admin.settings.bankSection')} note={t('admin.settings.internalNote')} />
        <div className="grid gap-4 sm:grid-cols-2">
          <TextField id="bank-name" label={t('admin.settings.fields.accountName')} autoComplete="off" error={errors.bank?.accountName?.message} {...register('bank.accountName')} />
          <TextField
            id="bank-number"
            label={t('admin.settings.fields.accountNumber')}
            inputMode="numeric"
            autoComplete="off"
            error={errors.bank?.accountNumber?.message}
            {...register('bank.accountNumber')}
          />
          <TextField id="bank-ifsc" label={t('admin.settings.fields.ifsc')} autoComplete="off" error={errors.bank?.ifsc?.message} {...register('bank.ifsc')} />
          <TextField id="bank-bank" label={t('admin.settings.fields.bankName')} autoComplete="off" error={errors.bank?.bankName?.message} {...register('bank.bankName')} />
        </div>
      </Card>

      <Card>
        <SectionTitle title={t('admin.settings.contactSection')} note={t('admin.settings.publicNote')} />
        <div className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <TextField id="contact-email" type="email" label={t('admin.settings.fields.email')} error={errors.contactEmail?.message} {...register('contactEmail')} />
            <TextField id="contact-phone" type="tel" label={t('admin.settings.fields.phone')} error={errors.contactPhone?.message} {...register('contactPhone')} />
          </div>
          <TranslatableField name="contactAddress" label={t('admin.settings.fields.address')} register={register} errors={errors} multiline rows={2} />
        </div>
      </Card>

      <Card>
        <SectionTitle title={t('admin.settings.socialSection')} note={t('admin.settings.publicNote')} />
        <ul className="space-y-3">
          {social.fields.map((field, index) => (
            <li key={field.id} className="grid gap-3 sm:grid-cols-[10rem_minmax(0,1fr)_auto] sm:items-end">
              <SelectField
                id={`social-${index}-platform`}
                label={t('admin.settings.fields.platform')}
                error={errors.socialLinks?.[index]?.platform?.message}
                {...register(`socialLinks.${index}.platform`)}
              >
                {SOCIAL_PLATFORMS.map((p) => (
                  <option key={p} value={p}>
                    {t(`admin.settings.platforms.${p}`)}
                  </option>
                ))}
              </SelectField>
              <TextField
                id={`social-${index}-url`}
                type="url"
                label={t('admin.settings.fields.url')}
                placeholder="https://"
                error={errors.socialLinks?.[index]?.url?.message}
                {...register(`socialLinks.${index}.url`)}
              />
              <Button variant="ghost" size="sm" className="text-red-700" onClick={() => social.remove(index)}>
                {t('admin.upload.remove')}
              </Button>
            </li>
          ))}
        </ul>
        <Button
          variant="secondary"
          size="sm"
          className="mt-3"
          disabled={social.fields.length >= SOCIAL_PLATFORMS.length}
          onClick={() => social.append({ platform: unusedPlatform(), url: '' })}
        >
          {t('admin.settings.addSocial')}
        </Button>
      </Card>

      <div className="sticky bottom-0 -mx-4 border-t border-line bg-surface-muted/95 px-4 py-3 sm:-mx-6 sm:px-6">
        <Button type="submit" disabled={isSubmitting}>
          {isSubmitting ? t('admin.common.saving') : t('admin.settings.save')}
        </Button>
      </div>
    </form>
  )
}
