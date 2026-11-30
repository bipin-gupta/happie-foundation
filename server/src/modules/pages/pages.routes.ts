import { Router } from 'express';
import { validate } from '../../middleware/validate.js';
import { AppError } from '../../utils/AppError.js';
import { langQuerySchema, type LangQuery } from '../../utils/translatable.js';
import { pageKeyParamsSchema, type PageKeyParams } from './pages.schema.js';
import { getPublishedPage } from './pages.service.js';

export const pagesRouter = Router();

pagesRouter.get(
  '/:key',
  validate({ params: pageKeyParamsSchema, query: langQuerySchema }),
  async (req, res) => {
    const { key } = req.params as PageKeyParams;
    const { lang } = req.query as unknown as LangQuery; // parsed by validate()
    const page = await getPublishedPage(key, lang);
    if (!page) throw new AppError(404, 'NOT_FOUND', 'Page not found');
    res.json({ data: page });
  },
);
