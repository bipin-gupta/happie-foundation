import { Router } from 'express';
import { validate } from '../../middleware/validate.js';
import { langQuerySchema, type LangQuery } from '../../utils/translatable.js';
import { listPublishedFaqs } from './faqs.service.js';

export const faqsRouter = Router();

faqsRouter.get('/', validate({ query: langQuerySchema }), async (req, res) => {
  const { lang } = req.query as unknown as LangQuery; // parsed by validate()
  res.json({ data: await listPublishedFaqs(lang) });
});
