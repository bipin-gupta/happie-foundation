import { useTranslation } from 'react-i18next'
import { Container } from '../components/ui/Container'
import { PageIntro } from '../components/PageIntro'
import { PageSections } from '../components/public/PageSections'

export default function PrivacyPage() {
  const { t } = useTranslation()
  return (
    <Container>
      <PageIntro title={t('pages.privacy.title')} />
      <PageSections pageKey="privacy" emptyMessage={t('public.pageComingSoon')} />
    </Container>
  )
}
