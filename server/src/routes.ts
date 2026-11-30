import { Router } from 'express';
import { healthRouter } from './modules/health/health.routes.js';
import { eventsRouter } from './modules/events/events.routes.js';
import { galleryRouter } from './modules/gallery/gallery.routes.js';
import { pagesRouter } from './modules/pages/pages.routes.js';
import { faqsRouter } from './modules/faqs/faqs.routes.js';
import { settingsRouter } from './modules/settings/settings.routes.js';
import { createAuthRouter } from './modules/auth/auth.routes.js';

export function createApiRouter(): Router {
  const apiRouter = Router();

  apiRouter.use('/health', healthRouter);
  apiRouter.use('/events', eventsRouter);
  apiRouter.use('/gallery', galleryRouter);
  apiRouter.use('/pages', pagesRouter);
  apiRouter.use('/faqs', faqsRouter);
  apiRouter.use('/settings', settingsRouter);
  apiRouter.use('/auth', createAuthRouter());

  return apiRouter;
}
