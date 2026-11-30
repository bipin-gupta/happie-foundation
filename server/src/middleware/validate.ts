import type { RequestHandler } from 'express';
import type { z } from 'zod';
import { AppError } from '../utils/AppError.js';

type Location = 'body' | 'query' | 'params';

export type RequestSchemas = Partial<Record<Location, z.ZodType>>;

export interface ValidationIssue {
  location: Location;
  path: string;
  message: string;
}

const LOCATIONS: readonly Location[] = ['params', 'query', 'body'];

/**
 * Validates req.params / req.query / req.body against Zod schemas.
 * On success the parsed values (coerced, defaults applied, unknown keys
 * stripped) replace the originals. On failure, responds 400 VALIDATION_ERROR.
 */
export function validate(schemas: RequestSchemas): RequestHandler {
  return (req, _res, next) => {
    const issues: ValidationIssue[] = [];
    const parsed: Partial<Record<Location, unknown>> = {};

    for (const location of LOCATIONS) {
      const schema = schemas[location];
      if (!schema) continue;

      const result = schema.safeParse(req[location] ?? {});
      if (result.success) {
        parsed[location] = result.data;
      } else {
        for (const issue of result.error.issues) {
          issues.push({ location, path: issue.path.map(String).join('.'), message: issue.message });
        }
      }
    }

    if (issues.length > 0) {
      next(new AppError(400, 'VALIDATION_ERROR', 'Request validation failed', issues));
      return;
    }

    if ('body' in parsed) req.body = parsed.body;
    if ('params' in parsed) req.params = parsed.params as typeof req.params;
    if ('query' in parsed) {
      // Express 5 defines req.query as a getter, so plain assignment throws.
      Object.defineProperty(req, 'query', {
        value: parsed.query,
        writable: true,
        enumerable: true,
        configurable: true,
      });
    }
    next();
  };
}
