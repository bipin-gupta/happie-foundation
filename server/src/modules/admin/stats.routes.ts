import { Router } from 'express';
import { EventModel } from '../events/events.model.js';
import { GalleryItemModel } from '../gallery/gallery.model.js';
import { FaqModel } from '../faqs/faqs.model.js';

export const adminStatsRouter = Router();

adminStatsRouter.get('/', async (_req, res) => {
  const now = new Date();
  const [eventsTotal, eventsPublished, eventsUpcoming, galleryTotal, galleryPublished, faqsTotal, faqsPublished] =
    await Promise.all([
      EventModel.countDocuments(),
      EventModel.countDocuments({ status: 'published' }),
      EventModel.countDocuments({
        status: 'published',
        $or: [{ endsAt: { $gte: now } }, { endsAt: null, startsAt: { $gte: now } }],
      }),
      GalleryItemModel.countDocuments(),
      GalleryItemModel.countDocuments({ status: 'published' }),
      FaqModel.countDocuments(),
      FaqModel.countDocuments({ status: 'published' }),
    ]);
  res.json({
    data: {
      events: { total: eventsTotal, published: eventsPublished, draft: eventsTotal - eventsPublished, upcoming: eventsUpcoming },
      gallery: { total: galleryTotal, published: galleryPublished },
      faqs: { total: faqsTotal, published: faqsPublished },
    },
  });
});
