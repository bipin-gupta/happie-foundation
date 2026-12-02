import { Link } from 'react-router'
import type { PublicEventSummary } from '../../types/public'
import { cloudinaryUrl, IMAGE_SIZES } from '../../utils/cloudinary'
import { DATE_LOCALES, formatDateTimeIST } from '../../utils/dates'
import { useLang } from '../../hooks/useLang'

export function EventCard({ event }: { event: PublicEventSummary }) {
  const lang = useLang()
  return (
    <article className="group overflow-hidden rounded-xl border border-line bg-surface shadow-sm transition-shadow hover:shadow-md">
      <Link to={`/events/${event.slug}`} className="block focus-visible:outline-2 focus-visible:outline-brand-600">
        <div className="aspect-[4/3] w-full bg-brand-50">
          {event.coverImage && (
            <img
              src={cloudinaryUrl(event.coverImage.url, IMAGE_SIZES.card)}
              alt=""
              loading="lazy"
              decoding="async"
              className="size-full object-cover"
            />
          )}
        </div>
        <div className="p-4">
          <p className="text-sm font-medium text-brand-700">
            <time dateTime={event.startsAt}>{formatDateTimeIST(event.startsAt, DATE_LOCALES[lang])} IST</time>
          </p>
          <h3 className="mt-1 text-lg font-semibold text-ink group-hover:text-brand-700">{event.title}</h3>
          {event.location && <p className="mt-1 text-sm text-ink-muted">{event.location}</p>}
        </div>
      </Link>
    </article>
  )
}
