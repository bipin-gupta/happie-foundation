import { z } from 'zod';

/** ISO 8601 date-time with timezone (what the client sends), parsed to a Date. */
export const isoDateTime = z.iso.datetime({ offset: true }).transform((value) => new Date(value));
