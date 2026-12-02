import { useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { publicApi, publicKeys } from '../../services/publicApi'
import { ApiError } from '../../services/api'
import { useLang } from '../../hooks/useLang'
import { splitParagraphs } from '../../utils/paragraphs'
import { EmptyState, ErrorState, LoadingRegion, TextSkeleton } from './States'

/**
 * Renders a CMS page (home/about/privacy) as headed sections of plain-text
 * paragraphs. A page that isn't published yet shows a friendly empty state.
 */
export function PageSections({ pageKey, emptyMessage }: { pageKey: 'home' | 'about' | 'privacy'; emptyMessage: string }) {
  const { t } = useTranslation()
  const lang = useLang()
  const page = useQuery({ queryKey: publicKeys.page(pageKey, lang), queryFn: () => publicApi.page(pageKey, lang) })

  if (page.isPending) {
    return (
      <LoadingRegion label={t('public.loading')}>
        <TextSkeleton lines={6} />
      </LoadingRegion>
    )
  }
  if (page.isError) {
    if (page.error instanceof ApiError && page.error.status === 404) return <EmptyState message={emptyMessage} />
    return <ErrorState onRetry={() => void page.refetch()} />
  }
  if (page.data.sections.length === 0) return <EmptyState message={emptyMessage} />

  return (
    <div className="space-y-10">
      {page.data.sections.map((section) => (
        <section key={section.key} aria-labelledby={`section-${section.key}`} className="max-w-3xl">
          <h2 id={`section-${section.key}`} className="text-2xl font-semibold text-ink">
            {section.heading}
          </h2>
          <div className="mt-3 space-y-4 leading-relaxed text-ink-muted">
            {splitParagraphs(section.body).map((paragraph, i) => (
              <p key={i} className="whitespace-pre-line">
                {paragraph}
              </p>
            ))}
          </div>
        </section>
      ))}
    </div>
  )
}
