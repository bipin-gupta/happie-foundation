import { useTranslation } from 'react-i18next'
import { Container } from '../components/ui/Container'
import { Card } from '../components/ui/Card'
import { PageIntro } from '../components/PageIntro'

export default function DonatePage() {
  const { t } = useTranslation()
  return (
    <Container>
      <PageIntro title={t('pages.donate.title')} intro={t('pages.donate.intro')} />
      <Card>
        <p className="text-ink-muted">{t('placeholder.content')}</p>
      </Card>
    </Container>
  )
}
