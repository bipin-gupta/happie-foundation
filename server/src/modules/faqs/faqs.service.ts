import { localize, type Lang } from '../../utils/translatable.js';
import { FaqModel, type FaqDoc } from './faqs.model.js';

export interface PublicFaq {
  id: string;
  question: string;
  answer: string;
}

export async function listPublishedFaqs(lang: Lang): Promise<PublicFaq[]> {
  const docs = await FaqModel.find({ status: 'published' })
    .sort({ order: 1, createdAt: 1 })
    .lean<FaqDoc[]>();
  return docs.map((doc) => ({
    id: doc._id.toString(),
    question: localize(doc.question, lang),
    answer: localize(doc.answer, lang),
  }));
}
