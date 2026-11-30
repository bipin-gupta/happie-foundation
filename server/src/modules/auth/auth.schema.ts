import { z } from 'zod';

export const loginBodySchema = z.object({
  // Trim/lowercase first, then validate (z.email().trim() would validate the untrimmed value).
  email: z.string().trim().toLowerCase().pipe(z.email().max(254)),
  password: z.string().min(1, 'is required').max(200),
});
export type LoginBody = z.output<typeof loginBodySchema>;
