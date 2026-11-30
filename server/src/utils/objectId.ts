import { z } from 'zod';

export const objectIdSchema = z.string().regex(/^[a-f0-9]{24}$/i, 'must be a valid id');

export const idParamsSchema = z.object({ id: objectIdSchema });
export type IdParams = z.output<typeof idParamsSchema>;

/** Body for "reorder" endpoints: the complete list of ids in the new order. */
export const reorderBodySchema = z.object({
  ids: z
    .array(objectIdSchema)
    .max(500)
    .refine((ids) => new Set(ids).size === ids.length, 'ids must not contain duplicates'),
});
export type ReorderBody = z.output<typeof reorderBodySchema>;
