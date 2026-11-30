import type { QueryFilter } from 'mongoose';
import { localize } from '../../utils/translatable.js';
import { GalleryItemModel, type GalleryItemDoc } from './gallery.model.js';
import type { ListGalleryQuery } from './gallery.schema.js';

export interface PublicGalleryItem {
  id: string;
  title: string;
  image: { url: string };
  category: string | null;
  eventId: string | null;
}

export async function listPublishedGallery({
  category,
  eventId,
  lang,
}: ListGalleryQuery): Promise<PublicGalleryItem[]> {
  const filter: QueryFilter<GalleryItemDoc> = { status: 'published' };
  if (category) filter.category = category;
  if (eventId) filter.eventId = eventId;

  const docs = await GalleryItemModel.find(filter)
    .sort({ displayOrder: 1, createdAt: -1 })
    .lean<GalleryItemDoc[]>();

  return docs.map((doc) => ({
    id: doc._id.toString(),
    title: localize(doc.title, lang),
    image: { url: doc.image.url },
    category: doc.category ?? null,
    eventId: doc.eventId ? doc.eventId.toString() : null,
  }));
}
