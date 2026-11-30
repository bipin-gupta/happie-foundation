import { Schema, model, type Types } from 'mongoose';
import { translatableSchema, type Translatable } from '../../utils/translatable.js';
import { CONTENT_STATUSES, type ContentStatus } from '../events/events.model.js';

export const PAGE_KEYS = ['home', 'about', 'privacy'] as const;
export type PageKey = (typeof PAGE_KEYS)[number];

export interface PageSection {
  key: string;
  heading: Translatable;
  body: Translatable;
}

export interface PageDoc {
  _id: Types.ObjectId;
  key: PageKey;
  sections: PageSection[];
  status: ContentStatus;
  createdAt: Date;
  updatedAt: Date;
}

const sectionSchema = new Schema<PageSection>(
  {
    key: { type: String, required: true, trim: true },
    heading: { type: translatableSchema, required: true },
    body: { type: translatableSchema, required: true },
  },
  { _id: false },
);

const pageSchema = new Schema<PageDoc>(
  {
    key: { type: String, enum: PAGE_KEYS, required: true },
    sections: { type: [sectionSchema], default: [] },
    status: { type: String, enum: CONTENT_STATUSES, default: 'draft' },
  },
  { timestamps: true, collection: 'pages' },
);

pageSchema.index({ key: 1 }, { unique: true });

export const PageModel = model<PageDoc>('Page', pageSchema);
