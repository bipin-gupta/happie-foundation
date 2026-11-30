import type { QueryFilter, SortOrder } from 'mongoose';
import { localize, type Lang } from '../../utils/translatable.js';
import { toPublicImage } from '../../utils/image.js';
import { paginate, type Paginated } from '../../utils/pagination.js';
import { EventModel, type EventDoc } from './events.model.js';
import type { ListEventsQuery } from './events.schema.js';

export interface PublicEventSummary {
  id: string;
  slug: string;
  title: string;
  description: string;
  startsAt: string;
  endsAt: string | null;
  location: string | null;
  coverImage: { url: string } | null;
}

export interface PublicEvent extends PublicEventSummary {
  gallery: { url: string }[];
}

/**
 * Upcoming = not finished yet (endsAt, or startsAt when there is no endsAt,
 * is in the future), so an event in progress still counts as upcoming.
 */
function whenFilter(when: 'upcoming' | 'past', now: Date): QueryFilter<EventDoc> {
  return when === 'upcoming'
    ? { $or: [{ endsAt: { $gte: now } }, { endsAt: null, startsAt: { $gte: now } }] }
    : { $or: [{ endsAt: { $lt: now } }, { endsAt: null, startsAt: { $lt: now } }] };
}

export async function listPublishedEvents(
  { status, page, limit, lang }: ListEventsQuery,
  now: Date = new Date(),
): Promise<Paginated<PublicEventSummary>> {
  const filter: QueryFilter<EventDoc> = { status: 'published', ...whenFilter(status, now) };
  // Upcoming: soonest first. Past: most recent first. _id breaks ties for stable paging.
  const sort: Record<string, SortOrder> = status === 'upcoming' ? { startsAt: 1, _id: 1 } : { startsAt: -1, _id: -1 };

  const [docs, total] = await Promise.all([
    EventModel.find(filter)
      .sort(sort)
      .skip((page - 1) * limit)
      .limit(limit)
      .lean<EventDoc[]>(),
    EventModel.countDocuments(filter),
  ]);

  return paginate(
    docs.map((doc) => toSummary(doc, lang)),
    total,
    page,
    limit,
  );
}

export async function getPublishedEventBySlug(slug: string, lang: Lang): Promise<PublicEvent | null> {
  const doc = await EventModel.findOne({ slug, status: 'published' }).lean<EventDoc>();
  if (!doc) return null;
  return {
    ...toSummary(doc, lang),
    gallery: doc.gallery.map((image) => ({ url: image.url })),
  };
}

function toSummary(doc: EventDoc, lang: Lang): PublicEventSummary {
  return {
    id: doc._id.toString(),
    slug: doc.slug,
    title: localize(doc.title, lang),
    description: localize(doc.description, lang),
    startsAt: doc.startsAt.toISOString(),
    endsAt: doc.endsAt ? doc.endsAt.toISOString() : null,
    location: localize(doc.location, lang),
    coverImage: toPublicImage(doc.coverImage),
  };
}
