import { AppError } from '../../utils/AppError.js';
import { toAdminTranslatable, type Translatable } from '../../utils/translatable.js';
import { paginate, type Paginated } from '../../utils/pagination.js';
import type { ImageRef } from '../../utils/image.js';
import { deleteImagesSafely, uploadImage } from '../../integrations/cloudinary.js';
import { GalleryItemModel } from '../gallery/gallery.model.js';
import { EventModel, type ContentStatus, type EventDoc } from './events.model.js';
import type { CreateEventBody, ListAdminEventsQuery, UpdateEventBody } from './events.admin.schema.js';

export const MAX_EVENT_GALLERY_IMAGES = 10;

export interface AdminEvent {
  id: string;
  slug: string;
  title: Required<Translatable>;
  description: Required<Translatable>;
  startsAt: string;
  endsAt: string | null;
  location: Required<Translatable> | null;
  coverImage: ImageRef | null;
  gallery: ImageRef[];
  status: ContentStatus;
  createdAt: string;
  updatedAt: string;
}

export function toAdminEvent(doc: EventDoc): AdminEvent {
  return {
    id: doc._id.toString(),
    slug: doc.slug,
    title: toAdminTranslatable(doc.title),
    description: toAdminTranslatable(doc.description),
    startsAt: doc.startsAt.toISOString(),
    endsAt: doc.endsAt ? doc.endsAt.toISOString() : null,
    location: toAdminTranslatable(doc.location),
    coverImage: doc.coverImage ? { url: doc.coverImage.url, publicId: doc.coverImage.publicId } : null,
    gallery: doc.gallery.map(({ url, publicId }) => ({ url, publicId })),
    status: doc.status,
    createdAt: doc.createdAt.toISOString(),
    updatedAt: doc.updatedAt.toISOString(),
  };
}

async function findOr404(id: string) {
  const event = await EventModel.findById(id);
  if (!event) throw new AppError(404, 'NOT_FOUND', 'Event not found');
  return event;
}

export async function listAdminEvents({ status, page, limit }: ListAdminEventsQuery): Promise<Paginated<AdminEvent>> {
  const filter = status ? { status } : {};
  const [docs, total] = await Promise.all([
    EventModel.find(filter)
      .sort({ startsAt: -1, _id: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean<EventDoc[]>(),
    EventModel.countDocuments(filter),
  ]);
  return paginate(docs.map(toAdminEvent), total, page, limit);
}

export async function getAdminEvent(id: string): Promise<AdminEvent> {
  return toAdminEvent((await findOr404(id)).toObject());
}

export async function createEvent(input: CreateEventBody): Promise<AdminEvent> {
  const event = await EventModel.create({ ...input, status: input.status ?? 'draft' });
  return toAdminEvent(event.toObject());
}

/** Returns the updated event and the names of the fields that changed (for the audit log). */
export async function updateEvent(id: string, input: UpdateEventBody) {
  const event = await findOr404(id);
  event.set(input);
  const changed = event.modifiedPaths().filter((path) => !path.includes('.'));
  await event.save(); // runs the endsAt/startsAt check against the merged values
  return { event: toAdminEvent(event.toObject()), changed };
}

export async function setEventStatus(id: string, status: ContentStatus): Promise<AdminEvent> {
  const event = await findOr404(id);
  event.status = status;
  await event.save();
  return toAdminEvent(event.toObject());
}

/**
 * Deletes the event, unlinks gallery photos that referenced it (they are kept),
 * then removes its images from Cloudinary.
 */
export async function deleteEvent(id: string) {
  const event = await findOr404(id);
  const publicIds = [
    ...(event.coverImage ? [event.coverImage.publicId] : []),
    ...event.gallery.map((image) => image.publicId),
  ];
  await event.deleteOne();
  const { modifiedCount: unlinkedGalleryItems } = await GalleryItemModel.updateMany(
    { eventId: event._id },
    { $set: { eventId: null } },
  );
  const failedAssetDeletes = await deleteImagesSafely(publicIds);
  return { slug: event.slug, deletedAssets: publicIds.length, failedAssetDeletes, unlinkedGalleryItems };
}

/** Upload the new cover first, save, then delete the old one. */
export async function setEventCover(id: string, buffer: Buffer) {
  const event = await findOr404(id);
  const uploaded = await uploadImage(buffer, 'events');
  const previous = event.coverImage?.publicId;
  event.coverImage = uploaded;
  await event.save();
  const failedAssetDeletes = previous ? await deleteImagesSafely([previous]) : [];
  return { event: toAdminEvent(event.toObject()), failedAssetDeletes };
}

export async function removeEventCover(id: string) {
  const event = await findOr404(id);
  const previous = event.coverImage?.publicId;
  if (!previous) throw new AppError(404, 'NOT_FOUND', 'Event has no cover image');
  event.coverImage = null;
  await event.save();
  const failedAssetDeletes = await deleteImagesSafely([previous]);
  return { event: toAdminEvent(event.toObject()), publicId: previous, failedAssetDeletes };
}

export async function addEventGalleryImage(id: string, buffer: Buffer) {
  const event = await findOr404(id);
  // Check before uploading so a full gallery doesn't waste an upload.
  if (event.gallery.length >= MAX_EVENT_GALLERY_IMAGES) {
    throw new AppError(409, 'GALLERY_FULL', `An event can have at most ${MAX_EVENT_GALLERY_IMAGES} images`);
  }
  const uploaded = await uploadImage(buffer, 'events');
  // Atomic push guarded by the limit, in case two uploads race.
  const updated = await EventModel.findOneAndUpdate(
    { _id: event._id, [`gallery.${MAX_EVENT_GALLERY_IMAGES - 1}`]: { $exists: false } },
    { $push: { gallery: uploaded } },
    { new: true },
  ).lean<EventDoc>();
  if (!updated) {
    await deleteImagesSafely([uploaded.publicId]);
    throw new AppError(409, 'GALLERY_FULL', `An event can have at most ${MAX_EVENT_GALLERY_IMAGES} images`);
  }
  return { event: toAdminEvent(updated), image: uploaded };
}

export async function removeEventGalleryImage(id: string, publicId: string) {
  const updated = await EventModel.findOneAndUpdate(
    { _id: id, 'gallery.publicId': publicId },
    { $pull: { gallery: { publicId } } },
    { new: true },
  ).lean<EventDoc>();
  if (!updated) throw new AppError(404, 'NOT_FOUND', 'Image not found on this event');
  const failedAssetDeletes = await deleteImagesSafely([publicId]);
  return { event: toAdminEvent(updated), failedAssetDeletes };
}
