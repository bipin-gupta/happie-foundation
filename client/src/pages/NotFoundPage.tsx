import { useTranslation } from 'react-i18next'
import { Container } from '../components/ui/Container'
import { ButtonLink } from '../components/ui/Button'
import { PageIntro } from '../components/PageIntro'

export default function NotFoundPage() {
  const { t } = useTranslation()
  return (
    <Container>
      <PageIntro title={t('pages.notFound.title')} intro={t('pages.notFound.intro')} />
      <ButtonLink to="/">{t('pages.notFound.home')}</ButtonLink>
    </Container>
  )
}
