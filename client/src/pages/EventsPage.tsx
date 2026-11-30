import { useTranslation } from 'react-i18next'
import { Container } from '../components/ui/Container'
import { Card } from '../components/ui/Card'
import { PageIntro } from '../components/PageIntro'

export default function EventsPage() {
  const { t } = useTranslation()
  return (
    <Container>
      <PageIntro title={t('pages.events.title')} intro={t('pages.events.intro')} />
      <Card>
        <p className="text-ink-muted">{t('placeholder.content')}</p>
      </Card>
    </Container>
  )
}
