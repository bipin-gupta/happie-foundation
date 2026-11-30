import { z } from 'zod';
import { translatableInput } from '../../utils/translatable.js';
import { isoDateTime } from '../../utils/isoDate.js';
import { paginationQuerySchema } from '../../utils/pagination.js';
import { objectIdSchema } from '../../utils/objectId.js';
import { CONTENT_STATUSES } from './events.model.js';

const eventFields = {
  title: translatableInput(200),
  description: translatableInput(10_000),
  startsAt: isoDateTime,
  endsAt: isoDateTime.nullable().optional(),
  location: translatableInput(300).nullable().optional(),
  status: z.enum(CONTENT_STATUSES).optional(),
};

const endsAfterStart = (value: { startsAt?: Date; endsAt?: Date | null }) =>
  !value.startsAt || !value.endsAt || value.endsAt >= value.startsAt;
const endsAfterStartIssue = { message: 'endsAt must be on or after startsAt', path: ['endsAt'] };

export const createEventBodySchema = z.object(eventFields).refine(endsAfterStart, endsAfterStartIssue);
export type CreateEventBody = z.output<typeof createEventBodySchema>;

/** PATCH: any subset of fields. Slug is not editable, so shared links never break. */
export const updateEventBodySchema = z
  .object(eventFields)
  .partial()
  .strict()
  .refine((value) => Object.keys(value).length > 0, 'Provide at least one field to update')
  .refine(endsAfterStart, endsAfterStartIssue);
export type UpdateEventBody = z.output<typeof updateEventBodySchema>;

export const eventStatusBodySchema = z.object({ status: z.enum(CONTENT_STATUSES) });
export type EventStatusBody = z.output<typeof eventStatusBodySchema>;

export const listAdminEventsQuerySchema = paginationQuerySchema.extend({
  status: z.enum(CONTENT_STATUSES).optional(),
});
export type ListAdminEventsQuery = z.output<typeof listAdminEventsQuerySchema>;

export const eventGalleryImageParamsSchema = z.object({
  id: objectIdSchema,
  // Cloudinary public ids contain "/", so the client URL-encodes them.
  publicId: z.string().min(1).max(300),
});
export type EventGalleryImageParams = z.output<typeof eventGalleryImageParamsSchema>;
