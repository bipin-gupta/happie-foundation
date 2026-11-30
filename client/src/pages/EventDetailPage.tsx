import { useParams } from 'react-router'
import { useTranslation } from 'react-i18next'
import { Container } from '../components/ui/Container'
import { Card } from '../components/ui/Card'
import { ButtonLink } from '../components/ui/Button'
import { PageIntro } from '../components/PageIntro'

export default function EventDetailPage() {
  const { t } = useTranslation()
  const { slug = '' } = useParams()
  return (
    <Container>
      <PageIntro title={t('pages.eventDetail.title')} intro={t('pages.eventDetail.intro', { slug })} />
      <Card>
        <p className="text-ink-muted">{t('placeholder.content')}</p>
      </Card>
      <ButtonLink to="/events" variant="ghost" className="mt-6">
        {t('pages.eventDetail.back')}
      </ButtonLink>
    </Container>
  )
}
