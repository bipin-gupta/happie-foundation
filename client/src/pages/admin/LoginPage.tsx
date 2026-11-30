import { useMemo, useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { Navigate, useLocation, useNavigate } from 'react-router'
import { useTranslation } from 'react-i18next'
import { Card } from '../../components/ui/Card'
import { Button } from '../../components/ui/Button'
import { cn } from '../../components/ui/cn'
import { PageIntro } from '../../components/PageIntro'
import { Spinner } from '../../components/Spinner'
import { useAuth } from '../../hooks/useAuth'
import { ApiError } from '../../services/api'
import { createLoginSchema, type LoginFormValues } from './loginSchema'

const inputClass =
  'mt-1 block w-full rounded-lg border px-3 py-2 focus:border-brand-600 focus:outline-none'

/** Only allow redirecting back to admin pages we were sent from. */
function safeRedirect(from: unknown): string {
  return typeof from === 'string' && from.startsWith('/admin') && !from.startsWith('/admin/login')
    ? from
    : '/admin'
}

export default function LoginPage() {
  const { t } = useTranslation()
  const { status, login } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [formError, setFormError] = useState<string | null>(null)

  const schema = useMemo(() => createLoginSchema(t), [t])
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginFormValues>({ resolver: zodResolver(schema), defaultValues: { email: '', password: '' } })

  const redirectTo = safeRedirect((location.state as { from?: unknown } | null)?.from)

  if (status === 'loading') return <Spinner label={t('admin.auth.checking')} />
  if (status === 'authenticated') return <Navigate to={redirectTo} replace />

  const onSubmit = handleSubmit(async ({ email, password }) => {
    setFormError(null)
    try {
      await login(email, password)
      navigate(redirectTo, { replace: true })
    } catch (error) {
      setFormError(messageFor(error))
    }
  })

  function messageFor(error: unknown): string {
    if (error instanceof ApiError) {
      // Deliberately the same message for unknown email and wrong password.
      if (error.status === 401 || error.status === 400) return t('admin.login.errors.invalidCredentials')
      if (error.status === 429) return t('admin.login.errors.tooManyAttempts')
      if (error.status === 0 || error.status >= 500) return t('admin.login.errors.unavailable')
    }
    return t('admin.login.errors.generic')
  }

  return (
    <main className="flex min-h-dvh items-center justify-center bg-surface-muted p-4">
      <Card className="w-full max-w-sm">
        <PageIntro title={t('admin.login.title')} />
        <form className="space-y-4" onSubmit={onSubmit} noValidate>
          {formError && (
            <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-800">
              {formError}
            </p>
          )}

          <div>
            <label htmlFor="login-email" className="block text-sm font-medium">
              {t('admin.login.email')}
            </label>
            <input
              id="login-email"
              type="email"
              autoComplete="username"
              aria-invalid={errors.email ? true : undefined}
              aria-describedby={errors.email ? 'login-email-error' : undefined}
              className={cn(inputClass, errors.email ? 'border-red-500' : 'border-line')}
              {...register('email')}
            />
            {errors.email && (
              <p id="login-email-error" className="mt-1 text-sm text-red-700">
                {errors.email.message}
              </p>
            )}
          </div>

          <div>
            <label htmlFor="login-password" className="block text-sm font-medium">
              {t('admin.login.password')}
            </label>
            <input
              id="login-password"
              type="password"
              autoComplete="current-password"
              aria-invalid={errors.password ? true : undefined}
              aria-describedby={errors.password ? 'login-password-error' : undefined}
              className={cn(inputClass, errors.password ? 'border-red-500' : 'border-line')}
              {...register('password')}
            />
            {errors.password && (
              <p id="login-password-error" className="mt-1 text-sm text-red-700">
                {errors.password.message}
              </p>
            )}
          </div>

          <Button type="submit" className="w-full" disabled={isSubmitting}>
            {isSubmitting ? t('admin.login.submitting') : t('admin.login.submit')}
          </Button>
        </form>
      </Card>
    </main>
  )
}
