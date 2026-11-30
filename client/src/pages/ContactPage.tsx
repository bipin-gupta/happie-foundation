import { useTranslation } from 'react-i18next'
import { Container } from '../components/ui/Container'
import { Card } from '../components/ui/Card'
import { PageIntro } from '../components/PageIntro'

export default function ContactPage() {
  const { t } = useTranslation()
  return (
    <Container>
      <PageIntro title={t('pages.contact.title')} intro={t('pages.contact.intro')} />
      <Card>
        <p className="text-ink-muted">{t('placeholder.content')}</p>
      </Card>
    </Container>
  )
}
