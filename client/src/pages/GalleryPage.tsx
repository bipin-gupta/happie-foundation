import { useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { Container } from '../components/ui/Container'
import { cn } from '../components/ui/cn'
import { PageIntro } from '../components/PageIntro'
import { Lightbox } from '../components/public/Lightbox'
import { EmptyState, ErrorState, LoadingRegion, Skeleton } from '../components/public/States'
import { publicApi, publicKeys } from '../services/publicApi'
import { useLang } from '../hooks/useLang'
import { cloudinaryUrl, IMAGE_SIZES } from '../utils/cloudinary'

export default function GalleryPage() {
  const { t } = useTranslation()
  const lang = useLang()
  const [category, setCategory] = useState<string | null>(null)
  const [photo, setPhoto] = useState<number | null>(null)
  const gallery = useQuery({ queryKey: publicKeys.gallery(lang), queryFn: () => publicApi.gallery(lang) })

  // The gallery is small, so it's fetched once and filtered here; the
  // category chips come from the photos themselves.
  const categories = useMemo(
    () => [...new Set((gallery.data ?? []).map((item) => item.category).filter((c): c is string => Boolean(c)))].sort(),
    [gallery.data],
  )
  const visible = (gallery.data ?? []).filter((item) => !category || item.category === category)
  const images = visible.map((item) => ({ url: item.image.url, alt: item.title }))

  return (
    <Container>
      <PageIntro title={t('pages.gallery.title')} intro={t('pages.gallery.intro')} />

      {gallery.isPending ? (
        <LoadingRegion label={t('public.loading')}>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
            {Array.from({ length: 8 }, (_, i) => (
              <Skeleton key={i} className="aspect-square w-full" />
            ))}
          </div>
        </LoadingRegion>
      ) : gallery.isError ? (
        <ErrorState onRetry={() => void gallery.refetch()} />
      ) : gallery.data.length === 0 ? (
        <EmptyState message={t('pages.gallery.empty')} />
      ) : (
        <>
          {categories.length > 0 && (
            <div role="group" aria-label={t('pages.gallery.filterLabel')} className="mb-6 flex flex-wrap gap-2">
              {[null, ...categories].map((value) => (
                <button
                  key={value ?? 'all'}
                  type="button"
                  aria-pressed={category === value}
                  onClick={() => {
                    setCategory(value)
                    setPhoto(null)
                  }}
                  className={cn(
                    'rounded-full border px-3 py-1 text-sm capitalize',
                    category === value ? 'border-brand-600 bg-brand-600 text-white' : 'border-line text-ink-muted',
                  )}
                >
                  {value ?? t('pages.gallery.all')}
                </button>
              ))}
            </div>
          )}
          <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
            {visible.map((item, i) => (
              <li key={item.id}>
                <button
                  type="button"
                  className="block w-full overflow-hidden rounded-lg focus-visible:outline-2 focus-visible:outline-brand-600"
                  onClick={() => setPhoto(i)}
                  aria-label={t('public.lightbox.open', { alt: item.title })}
                >
                  <img
                    src={cloudinaryUrl(item.image.url, IMAGE_SIZES.thumb)}
                    alt=""
                    loading="lazy"
                    decoding="async"
                    className="aspect-square w-full object-cover transition-transform hover:scale-105"
                  />
                </button>
              </li>
            ))}
          </ul>
          <Lightbox images={images} index={photo} onChange={setPhoto} />
        </>
      )}
    </Container>
  )
}
