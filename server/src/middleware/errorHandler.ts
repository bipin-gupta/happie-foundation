import type { ErrorRequestHandler } from 'express';
import { config } from '../config/env.js';
import { AppError } from '../utils/AppError.js';

interface ErrorBody {
  error: { code: string; message: string; details?: unknown; stack?: string };
}

/** Errors thrown by body-parser / http-errors carry these fields. */
interface HttpLikeError {
  status?: number;
  statusCode?: number;
  type?: string;
  expose?: boolean;
  message?: string;
}

export const errorHandler: ErrorRequestHandler = (err: unknown, _req, res, next) => {
  if (res.headersSent) {
    next(err);
    return;
  }

  let status = 500;
  let code = 'INTERNAL_ERROR';
  let message = 'Something went wrong';
  let details: unknown;

  if (err instanceof AppError) {
    ({ status, code, message, details } = err);
  } else if (isHttpLikeError(err)) {
    status = err.status ?? err.statusCode ?? 500;
    if (err.type === 'entity.parse.failed') {
      code = 'INVALID_JSON';
      message = 'Request body is not valid JSON';
    } else if (err.type === 'entity.too.large') {
      code = 'PAYLOAD_TOO_LARGE';
      message = 'Request body is too large';
    } else if (status < 500 && err.expose && err.message) {
      code = 'BAD_REQUEST';
      message = err.message;
    }
  }

  if (status >= 500) {
    console.error('[error]', err);
    // Outside production, surface the real message to speed up debugging.
    if (!config.isProduction && err instanceof Error) message = err.message;
  }

  const body: ErrorBody = { error: { code, message } };
  if (details !== undefined) body.error.details = details;
  if (!config.isProduction && err instanceof Error && status >= 500) body.error.stack = err.stack;

  res.status(status).json(body);
};

function isHttpLikeError(err: unknown): err is HttpLikeError {
  return typeof err === 'object' && err !== null && ('status' in err || 'statusCode' in err);
}
