import { Schema, model, type HydratedDocument, type Types } from 'mongoose';
import { translatableSchema, type Translatable } from '../../utils/translatable.js';
import { imageSchema, type ImageRef } from '../../utils/image.js';
import { slugify } from '../../utils/slugify.js';

export const CONTENT_STATUSES = ['draft', 'published'] as const;
export type ContentStatus = (typeof CONTENT_STATUSES)[number];

export interface EventDoc {
  _id: Types.ObjectId;
  title: Translatable;
  slug: string;
  description: Translatable;
  startsAt: Date;
  endsAt?: Date | null;
  location?: Translatable | null;
  coverImage?: ImageRef | null;
  gallery: ImageRef[];
  status: ContentStatus;
  createdAt: Date;
  updatedAt: Date;
}

const eventSchema = new Schema<EventDoc>(
  {
    title: { type: translatableSchema, required: true },
    slug: {
      type: String,
      required: true,
      trim: true,
      lowercase: true,
      match: [/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'slug must be URL-safe'],
    },
    description: { type: translatableSchema, required: true },
    startsAt: { type: Date, required: true },
    endsAt: { type: Date, default: null },
    location: { type: translatableSchema, default: null },
    coverImage: { type: imageSchema, default: null },
    gallery: { type: [imageSchema], default: [] },
    status: { type: String, enum: CONTENT_STATUSES, default: 'draft' },
  },
  { timestamps: true, collection: 'events' },
);

eventSchema.index({ slug: 1 }, { unique: true });
eventSchema.index({ startsAt: 1 });
eventSchema.index({ status: 1 });
// Serves the public list query: published + date range + sort by startsAt.
eventSchema.index({ status: 1, startsAt: 1 });

eventSchema.pre<HydratedDocument<EventDoc>>('validate', async function () {
  if (this.endsAt && this.startsAt && this.endsAt < this.startsAt) {
    this.invalidate('endsAt', 'endsAt must be on or after startsAt');
  }
  // Generate a slug only when none is set. Slugs are never regenerated on
  // title edits, so shared links keep working.
  if (!this.slug && this.title?.en) {
    this.slug = await generateUniqueSlug(this.title.en, this._id);
  }
});

export const EventModel = model<EventDoc>('Event', eventSchema);

/** "Annual Day" → "annual-day", or "annual-day-2", "-3"… if taken. */
export async function generateUniqueSlug(title: string, excludeId?: Types.ObjectId): Promise<string> {
  const base = slugify(title) || 'event';
  // base contains only [a-z0-9-], so it is safe inside a RegExp.
  const taken = await EventModel.find(
    { slug: new RegExp(`^${base}(?:-\\d+)?$`), ...(excludeId && { _id: { $ne: excludeId } }) },
    { slug: 1 },
  ).lean();

  const slugs = new Set(taken.map((doc) => doc.slug));
  if (!slugs.has(base)) return base;

  let n = 2;
  while (slugs.has(`${base}-${n}`)) n++;
  return `${base}-${n}`;
}
