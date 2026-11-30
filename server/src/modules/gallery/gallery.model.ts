import { Schema, model, type Types } from 'mongoose';
import { translatableSchema, type Translatable } from '../../utils/translatable.js';
import { imageSchema, type ImageRef } from '../../utils/image.js';
import { CONTENT_STATUSES, type ContentStatus } from '../events/events.model.js';

export interface GalleryItemDoc {
  _id: Types.ObjectId;
  title: Translatable;
  image: ImageRef;
  category?: string | null;
  eventId?: Types.ObjectId | null;
  displayOrder: number;
  /** Not in Blueprint §4; added so uploads can be staged before publishing. */
  status: ContentStatus;
  createdAt: Date;
  updatedAt: Date;
}

const galleryItemSchema = new Schema<GalleryItemDoc>(
  {
    title: { type: translatableSchema, required: true },
    image: { type: imageSchema, required: true },
    // Free-form, normalised so "Events " and "events" match.
    category: { type: String, trim: true, lowercase: true, default: null },
    eventId: { type: Schema.Types.ObjectId, ref: 'Event', default: null },
    displayOrder: { type: Number, default: 0 },
    status: { type: String, enum: CONTENT_STATUSES, default: 'published' },
  },
  { timestamps: true, collection: 'gallery' },
);

galleryItemSchema.index({ status: 1, category: 1, displayOrder: 1 });
galleryItemSchema.index({ eventId: 1 });

export const GalleryItemModel = model<GalleryItemDoc>('GalleryItem', galleryItemSchema);
