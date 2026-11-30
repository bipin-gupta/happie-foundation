import { z } from 'zod';
import { langQuerySchema } from '../../utils/translatable.js';
import { objectIdSchema } from '../../utils/objectId.js';

export const listGalleryQuerySchema = langQuerySchema.extend({
  category: z.string().trim().toLowerCase().min(1).max(50).optional(),
  eventId: objectIdSchema.optional(),
});
export type ListGalleryQuery = z.output<typeof listGalleryQuerySchema>;
