import type { RequestHandler } from 'express';
import session from 'express-session';
import MongoStore from 'connect-mongo';
import { config } from './env.js';
import { whenConnected } from './db.js';

export const SESSION_COOKIE_NAME = 'hf.sid';
export const SESSION_TTL_MS = 8 * 60 * 60 * 1000; // 8 hours

/**
 * CSRF note: sameSite=lax stops browsers sending this cookie on cross-site
 * POST/PUT/DELETE, and the API only parses JSON bodies (which a plain HTML
 * form on another site cannot send), so state-changing requests can't be
 * forged cross-site without a CSRF token.
 */
export function sessionCookieOptions() {
  return {
    httpOnly: true, // not readable from JavaScript, so XSS can't steal it
    secure: config.isProduction, // HTTPS only in production
    sameSite: 'lax' as const,
    path: '/',
  };
}

export function createSessionMiddleware(): RequestHandler {
  const store = MongoStore.create({
    // Reuse Mongoose's connection rather than opening a second one.
    clientPromise: whenConnected(),
    collectionName: 'sessions',
    ttl: SESSION_TTL_MS / 1000,
    autoRemove: 'native', // MongoDB TTL index deletes expired sessions
    stringify: false,
  });

  return session({
    name: SESSION_COOKIE_NAME,
    secret: config.sessionSecret,
    store,
    resave: false,
    saveUninitialized: false, // no cookie for anonymous visitors
    rolling: false,
    cookie: { ...sessionCookieOptions(), maxAge: SESSION_TTL_MS },
  });
}
