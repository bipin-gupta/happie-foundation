import { z } from 'zod';

// Any string: unknown keys get a 404, not a validation error.
export const pageKeyParamsSchema = z.object({ key: z.string().min(1).max(50) });
export type PageKeyParams = z.output<typeof pageKeyParamsSchema>;
