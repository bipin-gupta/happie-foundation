import { z } from 'zod';
import { langQuerySchema } from '../../utils/translatable.js';
import { paginationQuerySchema } from '../../utils/pagination.js';

export const listEventsQuerySchema = langQuerySchema.extend(paginationQuerySchema.shape).extend({
  status: z.enum(['upcoming', 'past']).default('upcoming'),
});
export type ListEventsQuery = z.output<typeof listEventsQuerySchema>;

export const eventSlugParamsSchema = z.object({ slug: z.string().min(1).max(120) });
export type EventSlugParams = z.output<typeof eventSlugParamsSchema>;
