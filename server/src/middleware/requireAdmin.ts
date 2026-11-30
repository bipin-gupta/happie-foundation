import type { RequestHandler } from 'express';
import { AppError } from '../utils/AppError.js';
import { findAdminForSession } from '../modules/auth/auth.service.js';
import { destroySession } from '../modules/auth/auth.session.js';

/** Allows the request only for a valid, active super_admin session. Sets req.admin. */
export const requireAdmin: RequestHandler = async (req, _res, next) => {
  const admin = await findAdminForSession(req.session);
  if (!admin) {
    // Clean up a session that is no longer valid (expired, reset, disabled).
    if (req.session?.adminId) await destroySession(req);
    throw new AppError(401, 'UNAUTHENTICATED', 'Please sign in');
  }
  req.admin = admin;
  next();
};
