import type { Request, RequestHandler } from 'express';
import multer from 'multer';
import { AppError } from '../utils/AppError.js';
import { ALLOWED_IMAGE_TYPES, MAX_IMAGE_BYTES } from '../integrations/cloudinary.js';

const parser = multer({
  storage: multer.memoryStorage(), // buffer goes straight to Cloudinary; nothing touches disk
  limits: { fileSize: MAX_IMAGE_BYTES, files: 1, fields: 10, fieldSize: 64 * 1024 },
  fileFilter: (_req, file, callback) => {
    // Cheap early rejection on the declared type; the real check is on the bytes.
    if ((ALLOWED_IMAGE_TYPES as readonly string[]).includes(file.mimetype)) callback(null, true);
    else callback(new AppError(400, 'INVALID_FILE_TYPE', 'Image must be a JPEG, PNG or WebP file'));
  },
});

/** Parses one multipart image field (default "image") into req.file. */
export function singleImage(field = 'image'): RequestHandler {
  const handler = parser.single(field);
  return (req, res, next) => {
    handler(req, res, (error: unknown) => {
      if (error instanceof multer.MulterError) {
        if (error.code === 'LIMIT_FILE_SIZE') {
          next(new AppError(413, 'FILE_TOO_LARGE', 'Image must be 5 MB or smaller'));
        } else {
          next(new AppError(400, 'INVALID_UPLOAD', `Invalid upload: ${error.message}`));
        }
        return;
      }
      next(error);
    });
  };
}

export function requireFile(req: Request): Express.Multer.File {
  if (!req.file) throw new AppError(400, 'FILE_REQUIRED', 'Attach an image in the "image" field');
  return req.file;
}

/**
 * Multipart requests carry metadata as a JSON string in a "data" field
 * (e.g. the gallery title), so it can be validated with the same Zod schemas.
 */
export function parseJsonField(req: Request, field = 'data'): unknown {
  const body = req.body as Record<string, unknown> | undefined;
  const raw = body?.[field];
  if (raw === undefined || raw === '') return {};
  if (typeof raw !== 'string') throw new AppError(400, 'VALIDATION_ERROR', `"${field}" must be a JSON string`);
  try {
    return JSON.parse(raw) as unknown;
  } catch {
    throw new AppError(400, 'VALIDATION_ERROR', `"${field}" is not valid JSON`);
  }
}
