import { Router } from 'express';
import { z } from 'zod';
import { validate } from '../../middleware/validate.js';
import { AppError } from '../../utils/AppError.js';
import { toAdminTranslatable, translatableInput, type Translatable } from '../../utils/translatable.js';
import { idParamsSchema, reorderBodySchema, type IdParams, type ReorderBody } from '../../utils/objectId.js';
import { applyOrder } from '../../utils/reorder.js';
import { AUDIT_ACTIONS, auditAdmin } from '../audit/audit.service.js';
import { CONTENT_STATUSES, type ContentStatus } from '../events/events.model.js';
import { FaqModel, type FaqDoc } from './faqs.model.js';

const faqFields = {
  question: translatableInput(300),
  answer: translatableInput(5_000),
  status: z.enum(CONTENT_STATUSES).optional(),
};
export const createFaqBodySchema = z.object(faqFields);
export const updateFaqBodySchema = z
  .object(faqFields)
  .partial()
  .strict()
  .refine((value) => Object.keys(value).length > 0, 'Provide at least one field to update');
type CreateFaqBody = z.output<typeof createFaqBodySchema>;
type UpdateFaqBody = z.output<typeof updateFaqBodySchema>;

export interface AdminFaq {
  id: string;
  question: Required<Translatable>;
  answer: Required<Translatable>;
  order: number;
  status: ContentStatus;
}

function toAdminFaq(doc: FaqDoc): AdminFaq {
  return {
    id: doc._id.toString(),
    question: toAdminTranslatable(doc.question),
    answer: toAdminTranslatable(doc.answer),
    order: doc.order,
    status: doc.status,
  };
}

async function listAll(): Promise<AdminFaq[]> {
  const docs = await FaqModel.find().sort({ order: 1, createdAt: 1 }).lean<FaqDoc[]>();
  return docs.map(toAdminFaq);
}

export const adminFaqsRouter = Router();

adminFaqsRouter.get('/', async (_req, res) => {
  res.json({ data: await listAll() });
});

adminFaqsRouter.post('/', validate({ body: createFaqBodySchema }), async (req, res) => {
  const body = req.body as CreateFaqBody;
  const last = await FaqModel.findOne().sort({ order: -1 }).lean<FaqDoc>();
  const faq = await FaqModel.create({ ...body, status: body.status ?? 'draft', order: last ? last.order + 1 : 0 });
  await auditAdmin(req, { action: AUDIT_ACTIONS.faqCreate, resource: 'faq', resourceId: faq._id.toString() });
  res.status(201).json({ data: toAdminFaq(faq.toObject()) });
});

adminFaqsRouter.put('/order', validate({ body: reorderBodySchema }), async (req, res) => {
  const { ids } = req.body as ReorderBody;
  await applyOrder(FaqModel, ids, 'order');
  await auditAdmin(req, { action: AUDIT_ACTIONS.faqReorder, resource: 'faq', metadata: { count: ids.length } });
  res.json({ data: await listAll() });
});

adminFaqsRouter.patch('/:id', validate({ params: idParamsSchema, body: updateFaqBodySchema }), async (req, res) => {
  const { id } = req.params as IdParams;
  const faq = await FaqModel.findById(id);
  if (!faq) throw new AppError(404, 'NOT_FOUND', 'FAQ not found');
  faq.set(req.body as UpdateFaqBody);
  const changed = faq.modifiedPaths().filter((path) => !path.includes('.'));
  await faq.save();
  await auditAdmin(req, { action: AUDIT_ACTIONS.faqUpdate, resource: 'faq', resourceId: id, metadata: { fields: changed } });
  res.json({ data: toAdminFaq(faq.toObject()) });
});

adminFaqsRouter.delete('/:id', validate({ params: idParamsSchema }), async (req, res) => {
  const { id } = req.params as IdParams;
  const faq = await FaqModel.findByIdAndDelete(id);
  if (!faq) throw new AppError(404, 'NOT_FOUND', 'FAQ not found');
  await auditAdmin(req, { action: AUDIT_ACTIONS.faqDelete, resource: 'faq', resourceId: id });
  res.status(204).end();
});
