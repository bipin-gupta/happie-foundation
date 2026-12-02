import { useState } from 'react'
import { useInfiniteQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { Container } from '../components/ui/Container'
import { Button } from '../components/ui/Button'
import { cn } from '../components/ui/cn'
import { PageIntro } from '../components/PageIntro'
import { EventCard } from '../components/public/EventCard'
import { EmptyState, ErrorState, EventCardSkeleton, LoadingRegion } from '../components/public/States'
import { publicApi, publicKeys } from '../services/publicApi'
import { useLang } from '../hooks/useLang'
import type { EventWhen } from '../types/public'

const TABS: EventWhen[] = ['upcoming', 'past']

export default function EventsPage() {
  const { t } = useTranslation()
  const lang = useLang()
  const [when, setWhen] = useState<EventWhen>('upcoming')

  // One cache entry per tab+language; "Load more" fetches the next page into it.
  const events = useInfiniteQuery({
    queryKey: publicKeys.events(when, lang),
    queryFn: ({ pageParam }) => publicApi.events(when, pageParam, lang),
    initialPageParam: 1,
    getNextPageParam: (last) => (last.page < last.totalPages ? last.page + 1 : undefined),
  })
  const items = events.data?.pages.flatMap((page) => page.items) ?? []

  return (
    <Container>
      <PageIntro title={t('pages.events.title')} intro={t('pages.events.intro')} />

      <div role="tablist" aria-label={t('pages.events.tabsLabel')} className="mb-6 flex gap-2">
        {TABS.map((tab) => (
          <button
            key={tab}
            type="button"
            role="tab"
            id={`events-tab-${tab}`}
            aria-selected={when === tab}
            aria-controls="events-panel"
            onClick={() => setWhen(tab)}
            className={cn(
              'rounded-full border px-4 py-2 text-sm font-medium',
              when === tab ? 'border-brand-600 bg-brand-600 text-white' : 'border-line text-ink-muted hover:text-ink',
            )}
          >
            {t(tab === 'upcoming' ? 'pages.events.upcoming' : 'pages.events.past')}
          </button>
        ))}
      </div>

      <div id="events-panel" role="tabpanel" aria-labelledby={`events-tab-${when}`}>
        {events.isPending ? (
          <LoadingRegion label={t('public.loading')}>
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {[0, 1, 2].map((i) => (
                <EventCardSkeleton key={i} />
              ))}
            </div>
          </LoadingRegion>
        ) : events.isError && items.length === 0 ? (
          <ErrorState onRetry={() => void events.refetch()} />
        ) : items.length === 0 ? (
          <EmptyState message={t(when === 'upcoming' ? 'pages.events.noUpcoming' : 'pages.events.noPast')} />
        ) : (
          <>
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {items.map((event) => (
                <EventCard key={event.id} event={event} />
              ))}
            </div>
            {events.hasNextPage && (
              <div className="mt-8 text-center">
                <Button
                  variant="secondary"
                  disabled={events.isFetchingNextPage}
                  onClick={() => void events.fetchNextPage()}
                >
                  {events.isFetchingNextPage ? t('public.loading') : t('pages.events.loadMore')}
                </Button>
              </div>
            )}
            {events.isFetchNextPageError && (
              <p role="alert" className="mt-4 text-center text-sm text-red-700">
                {t('public.loadError')}
              </p>
            )}
          </>
        )}
      </div>
    </Container>
  )
}
