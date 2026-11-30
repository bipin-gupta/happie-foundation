import { rateLimit } from 'express-rate-limit';
import type { RequestHandler } from 'express';
import { AppError } from '../utils/AppError.js';

export interface RateLimitOptions {
  /** Time window in milliseconds. */
  windowMs: number;
  /** Max requests per client IP per window. */
  limit: number;
}

/**
 * Per-IP rate limiter that responds with our standard error shape.
 * Not applied globally: attach it to sensitive routes (login, public forms).
 *
 * Note: uses in-memory storage, so limits are per Cloud Run instance.
 */
export function createRateLimiter({ windowMs, limit }: RateLimitOptions): RequestHandler {
  return rateLimit({
    windowMs,
    limit,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    handler: (_req, _res, next) => {
      next(new AppError(429, 'RATE_LIMITED', 'Too many requests, please try again later'));
    },
  });
}
