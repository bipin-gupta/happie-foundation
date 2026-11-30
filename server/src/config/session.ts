import type { RequestHandler } from 'express';
import session from 'express-session';
import MongoStore from 'connect-mongo';
import { config } from './env.js';
import { whenConnected } from './db.js';

export const SESSION_COOKIE_NAME = 'hf.sid';
export const SESSION_TTL_MS = 8 * 60 * 60 * 1000; // 8 hours

/**
 * CSRF: sameSite=lax stops browsers sending this cookie on cross-site
 * POST/PUT/PATCH/DELETE. On top of that, requireSameOrigin checks the Origin
 * header on admin/auth mutations (needed since multipart uploads, unlike JSON,
 * can be sent by a plain HTML form).
 */
export function sessionCookieOptions() {
  return {
    httpOnly: true, // not readable from JavaScript, so XSS can't steal it
    secure: config.isProduction, // HTTPS only in production
    sameSite: 'lax' as const,
    path: '/',
  };
}

let store: MongoStore | undefined;

/** One store per process: each store builds its TTL index, so don't create one per app. */
function getStore(): MongoStore {
  store ??= MongoStore.create({
    // Reuse Mongoose's connection rather than opening a second one.
    clientPromise: whenConnected(),
    collectionName: 'sessions',
    ttl: SESSION_TTL_MS / 1000,
    autoRemove: 'native', // MongoDB TTL index deletes expired sessions
    stringify: false,
  });
  return store;
}

export function createSessionMiddleware(): RequestHandler {
  return session({
    name: SESSION_COOKIE_NAME,
    secret: config.sessionSecret,
    store: getStore(),
    resave: false,
    saveUninitialized: false, // no cookie for anonymous visitors
    rolling: false,
    cookie: { ...sessionCookieOptions(), maxAge: SESSION_TTL_MS },
  });
}
