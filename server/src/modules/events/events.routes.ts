import { Router } from 'express';
import { validate } from '../../middleware/validate.js';
import { AppError } from '../../utils/AppError.js';
import { langQuerySchema, type LangQuery } from '../../utils/translatable.js';
import {
  eventSlugParamsSchema,
  listEventsQuerySchema,
  type EventSlugParams,
  type ListEventsQuery,
} from './events.schema.js';
import { getPublishedEventBySlug, listPublishedEvents } from './events.service.js';

export const eventsRouter = Router();

// validate() has already replaced req.query/params with the parsed values,
// so these casts reflect what's really there.
eventsRouter.get('/', validate({ query: listEventsQuerySchema }), async (req, res) => {
  const query = req.query as unknown as ListEventsQuery;
  res.json({ data: await listPublishedEvents(query) });
});

eventsRouter.get(
  '/:slug',
  validate({ params: eventSlugParamsSchema, query: langQuerySchema }),
  async (req, res) => {
    const { slug } = req.params as EventSlugParams;
    const { lang } = req.query as unknown as LangQuery;
    const event = await getPublishedEventBySlug(slug, lang);
    if (!event) throw new AppError(404, 'NOT_FOUND', 'Event not found');
    res.json({ data: event });
  },
);
