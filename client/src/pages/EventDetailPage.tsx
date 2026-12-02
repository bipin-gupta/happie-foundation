import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useParams } from 'react-router'
import { useTranslation } from 'react-i18next'
import { Container } from '../components/ui/Container'
import { ButtonLink } from '../components/ui/Button'
import { PageIntro } from '../components/PageIntro'
import { Lightbox } from '../components/public/Lightbox'
import { ErrorState, LoadingRegion, Skeleton, TextSkeleton } from '../components/public/States'
import { publicApi, publicKeys } from '../services/publicApi'
import { ApiError } from '../services/api'
import { useLang } from '../hooks/useLang'
import { cloudinaryUrl, IMAGE_SIZES } from '../utils/cloudinary'
import { DATE_LOCALES, formatDateTimeIST } from '../utils/dates'
import { excerpt, splitParagraphs } from '../utils/paragraphs'

export default function EventDetailPage() {
  const { t } = useTranslation()
  const lang = useLang()
  const { slug = '' } = useParams()
  const [photo, setPhoto] = useState<number | null>(null)
  const event = useQuery({ queryKey: publicKeys.event(slug, lang), queryFn: () => publicApi.event(slug, lang) })

  const back = (
    <ButtonLink to="/events" variant="ghost" className="mt-8">
      {t('pages.eventDetail.back')}
    </ButtonLink>
  )

  if (event.isPending) {
    return (
      <Container>
        <LoadingRegion label={t('public.loading')}>
          <Skeleton className="mb-4 h-9 w-2/3" />
          <Skeleton className="mb-8 aspect-[16/9] w-full max-w-4xl" />
          <TextSkeleton lines={5} />
        </LoadingRegion>
      </Container>
    )
  }

  if (event.isError) {
    const notFound = event.error instanceof ApiError && event.error.status === 404
    return (
      <Container>
        {notFound ? (
          <PageIntro title={t('pages.eventDetail.notFoundTitle')} intro={t('pages.eventDetail.notFoundIntro')} />
        ) : (
          <ErrorState onRetry={() => void event.refetch()} />
        )}
        {back}
      </Container>
    )
  }

  const data = event.data
  const locale = DATE_LOCALES[lang]
  const photos = data.gallery.map((image, i) => ({ url: image.url, alt: t('pages.eventDetail.photoAlt', { title: data.title, n: i + 1 }) }))

  return (
    <Container>
      <article>
        {/* In-app sharing/SEO. Link-preview bots get server-rendered tags from api/og-event. */}
        <meta name="description" content={excerpt(data.description)} />
        <PageIntro title={data.title}>
          <dl className="mt-4 grid gap-1 text-ink-muted sm:grid-cols-[auto_1fr] sm:gap-x-4">
            <dt className="font-medium text-ink">{t('pages.eventDetail.when')}</dt>
            <dd>
              <time dateTime={data.startsAt}>{formatDateTimeIST(data.startsAt, locale)}</time>
              {data.endsAt && (
                <>
                  {' – '}
                  <time dateTime={data.endsAt}>{formatDateTimeIST(data.endsAt, locale)}</time>
                </>
              )}{' '}
              IST
            </dd>
            {data.location && (
              <>
                <dt className="font-medium text-ink">{t('pages.eventDetail.where')}</dt>
                <dd>{data.location}</dd>
              </>
            )}
          </dl>
        </PageIntro>

        {data.coverImage && (
          <img
            src={cloudinaryUrl(data.coverImage.url, IMAGE_SIZES.hero)}
            alt=""
            decoding="async"
            className="mb-8 aspect-[16/9] w-full max-w-4xl rounded-xl object-cover"
          />
        )}

        <div className="max-w-3xl space-y-4 leading-relaxed text-ink-muted">
          {splitParagraphs(data.description).map((p, i) => (
            <p key={i} className="whitespace-pre-line">
              {p}
            </p>
          ))}
        </div>

        {photos.length > 0 && (
          <section aria-labelledby="event-photos" className="mt-10">
            <h2 id="event-photos" className="mb-4 text-xl font-semibold text-ink">
              {t('pages.eventDetail.photos')}
            </h2>
            <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
              {photos.map((image, i) => (
                <li key={image.url}>
                  <button
                    type="button"
                    className="block w-full overflow-hidden rounded-lg focus-visible:outline-2 focus-visible:outline-brand-600"
                    onClick={() => setPhoto(i)}
                    aria-label={t('public.lightbox.open', { alt: image.alt })}
                  >
                    <img src={cloudinaryUrl(image.url, IMAGE_SIZES.thumb)} alt="" loading="lazy" className="aspect-square w-full object-cover" />
                  </button>
                </li>
              ))}
            </ul>
            <Lightbox images={photos} index={photo} onChange={setPhoto} />
          </section>
        )}
      </article>
      {back}
    </Container>
  )
}
