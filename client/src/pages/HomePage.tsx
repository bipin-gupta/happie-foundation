import { useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { Container } from '../components/ui/Container'
import { ButtonLink } from '../components/ui/Button'
import { PageIntro } from '../components/PageIntro'
import { HealthBadge } from '../components/HealthBadge'
import { PageSections } from '../components/public/PageSections'
import { EventCard } from '../components/public/EventCard'
import { EmptyState, ErrorState, EventCardSkeleton, LoadingRegion } from '../components/public/States'
import { publicApi, publicKeys } from '../services/publicApi'
import { useLang } from '../hooks/useLang'

export default function HomePage() {
  const { t } = useTranslation()
  const lang = useLang()
  const upcoming = useQuery({
    queryKey: publicKeys.eventsPreview(lang),
    queryFn: () => publicApi.events('upcoming', 1, lang, 3),
  })

  return (
    <Container className="space-y-14">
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

      <PageSections pageKey="home" emptyMessage={t('public.pageComingSoon')} />

      <section aria-labelledby="home-upcoming">
        <div className="mb-6 flex items-end justify-between gap-4">
          <h2 id="home-upcoming" className="text-2xl font-semibold text-ink">
            {t('pages.home.upcomingTitle')}
          </h2>
          <ButtonLink to="/events" variant="ghost" size="sm">
            {t('pages.home.allEvents')}
          </ButtonLink>
        </div>
        {upcoming.isPending ? (
          <LoadingRegion label={t('public.loading')}>
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {[0, 1, 2].map((i) => (
                <EventCardSkeleton key={i} />
              ))}
            </div>
          </LoadingRegion>
        ) : upcoming.isError ? (
          <ErrorState onRetry={() => void upcoming.refetch()} />
        ) : upcoming.data.items.length === 0 ? (
          <EmptyState message={t('pages.events.noUpcoming')} />
        ) : (
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {upcoming.data.items.map((event) => (
              <EventCard key={event.id} event={event} />
            ))}
          </div>
        )}
      </section>

      {/* Statically false in production builds, so the badge is tree-shaken out. */}
      {import.meta.env.DEV && <HealthBadge />}
    </Container>
  )
}
