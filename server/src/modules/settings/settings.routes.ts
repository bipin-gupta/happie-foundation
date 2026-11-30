import { Router } from 'express';
import { validate } from '../../middleware/validate.js';
import { AppError } from '../../utils/AppError.js';
import { langQuerySchema, type LangQuery } from '../../utils/translatable.js';
import { getPublicSettings } from './settings.service.js';

export const settingsRouter = Router();

settingsRouter.get('/public', validate({ query: langQuerySchema }), async (req, res) => {
  const { lang } = req.query as unknown as LangQuery; // parsed by validate()
  const settings = await getPublicSettings(lang);
  if (!settings) throw new AppError(404, 'NOT_FOUND', 'Settings have not been configured');
  res.json({ data: settings });
});
