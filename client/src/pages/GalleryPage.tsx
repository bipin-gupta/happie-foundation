import { useTranslation } from 'react-i18next'
import { Container } from '../components/ui/Container'
import { Card } from '../components/ui/Card'
import { PageIntro } from '../components/PageIntro'

export default function GalleryPage() {
  const { t } = useTranslation()
  return (
    <Container>
      <PageIntro title={t('pages.gallery.title')} intro={t('pages.gallery.intro')} />
      <Card>
        <p className="text-ink-muted">{t('placeholder.content')}</p>
      </Card>
    </Container>
  )
}
