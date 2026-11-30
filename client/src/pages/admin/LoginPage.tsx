import { useTranslation } from 'react-i18next'
import { Card } from '../../components/ui/Card'
import { Button } from '../../components/ui/Button'
import { PageIntro } from '../../components/PageIntro'

const inputClass =
  'mt-1 block w-full rounded-lg border border-line px-3 py-2 focus:border-brand-600 focus:outline-none'

// TODO(M3): wire to POST /api/v1/auth/login.
export default function LoginPage() {
  const { t } = useTranslation()
  return (
    <main className="flex min-h-dvh items-center justify-center bg-surface-muted p-4">
      <Card className="w-full max-w-sm">
        <PageIntro title={t('admin.login.title')} />
        <form className="space-y-4" onSubmit={(event) => event.preventDefault()}>
          <label className="block text-sm font-medium">
            {t('admin.login.email')}
            <input type="email" name="email" autoComplete="username" className={inputClass} />
          </label>
          <label className="block text-sm font-medium">
            {t('admin.login.password')}
            <input type="password" name="password" autoComplete="current-password" className={inputClass} />
          </label>
          <Button type="submit" className="w-full" disabled>
            {t('admin.login.submit')}
          </Button>
          <p className="text-center text-sm text-ink-muted">{t('admin.login.notAvailable')}</p>
        </form>
      </Card>
    </main>
  )
}
