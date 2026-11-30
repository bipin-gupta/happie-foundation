import type { RequestHandler } from 'express';
import { ipKeyGenerator } from 'express-rate-limit';
import { createRateLimiter } from '../../middleware/rateLimit.js';

export const LOGIN_WINDOW_MS = 15 * 60 * 1000;
export const LOGIN_LIMIT_PER_IP_EMAIL = 5;
export const LOGIN_LIMIT_PER_IP = 20;

const MESSAGE = 'Too many sign-in attempts. Please try again in 15 minutes.';

// req.ip honours TRUST_PROXY. ipKeyGenerator groups IPv6 addresses by /56 subnet so
// one user can't rotate through their IPv6 range. (express-rate-limit checks that the
// key generator calls it directly, so it isn't wrapped in a helper.)

/**
 * Two limiters on login, counting failed attempts only (so normal sign-ins
 * never lock the admin out):
 *  - 5 per 15 min per IP + email: stops guessing one account's password
 *  - 20 per 15 min per IP: stops one IP trying many emails
 */
export function createLoginLimiters(): RequestHandler[] {
  return [
    createRateLimiter({
      windowMs: LOGIN_WINDOW_MS,
      limit: LOGIN_LIMIT_PER_IP,
      skipSuccessfulRequests: true,
      keyGenerator: (req) => `ip:${ipKeyGenerator(req.ip ?? 'unknown')}`,
      message: MESSAGE,
    }),
    createRateLimiter({
      windowMs: LOGIN_WINDOW_MS,
      limit: LOGIN_LIMIT_PER_IP_EMAIL,
      skipSuccessfulRequests: true,
      keyGenerator: (req) => {
        const body: unknown = req.body;
        const rawEmail =
          typeof body === 'object' && body !== null && 'email' in body && typeof body.email === 'string'
            ? body.email
            : '';
        return `ip-email:${ipKeyGenerator(req.ip ?? 'unknown')}:${rawEmail.trim().toLowerCase()}`;
      },
      message: MESSAGE,
    }),
  ];
}
