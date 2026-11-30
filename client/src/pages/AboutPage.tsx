import { useTranslation } from 'react-i18next'
import { Container } from '../components/ui/Container'
import { Card } from '../components/ui/Card'
import { PageIntro } from '../components/PageIntro'

export default function AboutPage() {
  const { t } = useTranslation()
  return (
    <Container>
      <PageIntro title={t('pages.about.title')} intro={t('pages.about.intro')} />
      <Card>
        <p className="text-ink-muted">{t('placeholder.content')}</p>
      </Card>
    </Container>
  )
}
