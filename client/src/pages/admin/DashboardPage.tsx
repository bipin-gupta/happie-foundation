import { useTranslation } from 'react-i18next'
import { Card } from '../../components/ui/Card'
import { PageIntro } from '../../components/PageIntro'

export default function DashboardPage() {
  const { t } = useTranslation()
  return (
    <>
      <PageIntro title={t('admin.dashboard.title')} intro={t('admin.dashboard.intro')} />
      <Card>
        <p className="text-ink-muted">{t('placeholder.content')}</p>
      </Card>
    </>
  )
}
