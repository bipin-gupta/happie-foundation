import { rateLimit, type Options } from 'express-rate-limit';
import type { RequestHandler } from 'express';
import { AppError } from '../utils/AppError.js';

export interface RateLimitOptions {
  /** Time window in milliseconds. */
  windowMs: number;
  /** Max counted requests per key per window. */
  limit: number;
  /** Defaults to the client IP (req.ip, which honours TRUST_PROXY). */
  keyGenerator?: Options['keyGenerator'];
  /** Count only failed requests (status >= 400). */
  skipSuccessfulRequests?: boolean;
  message?: string;
}

/**
 * Rate limiter that responds with our standard error shape.
 * Not applied globally: attach it to sensitive routes (login, public forms).
 *
 * In-memory store: counters are per Cloud Run instance and reset on restart.
 * Planned upgrade: a MongoDB-backed store (see README "Rate limiting").
 */
export function createRateLimiter({
  windowMs,
  limit,
  keyGenerator,
  skipSuccessfulRequests = false,
  message = 'Too many requests, please try again later',
}: RateLimitOptions): RequestHandler {
  return rateLimit({
    windowMs,
    limit,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    skipSuccessfulRequests,
    ...(keyGenerator && { keyGenerator }),
    handler: (_req, _res, next) => {
      next(new AppError(429, 'RATE_LIMITED', message));
    },
  });
}
