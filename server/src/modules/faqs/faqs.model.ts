import { Schema, model, type Types } from 'mongoose';
import { translatableSchema, type Translatable } from '../../utils/translatable.js';
import { CONTENT_STATUSES, type ContentStatus } from '../events/events.model.js';

export interface FaqDoc {
  _id: Types.ObjectId;
  question: Translatable;
  answer: Translatable;
  order: number;
  /** Published FAQs are also the approved source for the v2 AI assistant. */
  status: ContentStatus;
  createdAt: Date;
  updatedAt: Date;
}

const faqSchema = new Schema<FaqDoc>(
  {
    question: { type: translatableSchema, required: true },
    answer: { type: translatableSchema, required: true },
    order: { type: Number, default: 0 },
    status: { type: String, enum: CONTENT_STATUSES, default: 'draft' },
  },
  { timestamps: true, collection: 'faqs' },
);

faqSchema.index({ status: 1, order: 1 });

export const FaqModel = model<FaqDoc>('Faq', faqSchema);
