import { Router } from 'express';
import { requireAdmin } from '../../middleware/requireAdmin.js';
import { requireSameOrigin } from '../../middleware/requireSameOrigin.js';
import { adminEventsRouter } from '../events/events.admin.routes.js';
import { adminGalleryRouter } from '../gallery/gallery.admin.js';
import { adminPagesRouter } from '../pages/pages.admin.js';
import { adminFaqsRouter } from '../faqs/faqs.admin.js';
import { adminSettingsRouter } from '../settings/settings.admin.js';
import { adminStatsRouter } from './stats.routes.js';

/**
 * Everything under /api/v1/admin. Order matters: the CSRF check and the
 * session check run before any upload is parsed.
 */
export function createAdminRouter(): Router {
  const router = Router();
  router.use(requireSameOrigin, requireAdmin);

  router.use('/stats', adminStatsRouter);
  router.use('/events', adminEventsRouter);
  router.use('/gallery', adminGalleryRouter);
  router.use('/pages', adminPagesRouter);
  router.use('/faqs', adminFaqsRouter);
  router.use('/settings', adminSettingsRouter);
  return router;
}
