import type { RequestHandler } from 'express';
import { config } from '../config/env.js';
import { AppError } from '../utils/AppError.js';

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

/**
 * CSRF defence for state-changing admin/auth requests, on top of SameSite=Lax:
 *  - if the browser sent an Origin header, it must be one of CLIENT_ORIGIN;
 *  - otherwise, reject if Sec-Fetch-Site says the request is cross-site.
 * Requests with neither header (curl, server-to-server) carry no browser
 * cookies by accident, so they are allowed and still need a valid session.
 * Needed now because multipart uploads can be sent by a plain HTML form.
 */
export const requireSameOrigin: RequestHandler = (req, _res, next) => {
  if (SAFE_METHODS.has(req.method)) {
    next();
    return;
  }
  const origin = req.get('origin');
  if (origin !== undefined) {
    if (!config.clientOrigins.includes(origin)) {
      throw new AppError(403, 'CROSS_SITE_REQUEST', 'Cross-site request blocked');
    }
  } else if (req.get('sec-fetch-site') === 'cross-site') {
    throw new AppError(403, 'CROSS_SITE_REQUEST', 'Cross-site request blocked');
  }
  next();
};
