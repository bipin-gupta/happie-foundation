import { useTranslation } from 'react-i18next'
import { Container } from '../components/ui/Container'
import { ButtonLink } from '../components/ui/Button'
import { PageIntro } from '../components/PageIntro'
import { HealthBadge } from '../components/HealthBadge'

export default function HomePage() {
  const { t } = useTranslation()
  return (
    <Container>
      <PageIntro title={t('pages.home.title')} intro={t('pages.home.intro')}>
        <div className="mt-6 flex flex-wrap gap-3">
          <ButtonLink to="/donate" size="lg">
            {t('pages.home.donateCta')}
          </ButtonLink>
          <ButtonLink to="/volunteer" size="lg" variant="secondary">
            {t('pages.home.volunteerCta')}
          </ButtonLink>
        </div>
      </PageIntro>
      {/* Statically false in production builds, so the badge is tree-shaken out. */}
      {import.meta.env.DEV && <HealthBadge />}
    </Container>
  )
}
