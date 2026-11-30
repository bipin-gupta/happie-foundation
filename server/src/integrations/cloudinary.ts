import { v2 as cloudinary, type UploadApiResponse } from 'cloudinary';
import { config } from '../config/env.js';
import { AppError } from '../utils/AppError.js';
import type { ImageRef } from '../utils/image.js';

export const MAX_IMAGE_BYTES = 5 * 1024 * 1024; // 5 MB
export const ALLOWED_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'] as const;
export type ImageType = (typeof ALLOWED_IMAGE_TYPES)[number];

/** Public Cloudinary folders for site images. */
export type ImageFolder = 'events' | 'gallery' | 'settings';

/**
 * Detects the real type from the file's first bytes ("magic numbers").
 * The browser-supplied Content-Type is just a claim and is never trusted.
 */
export function detectImageType(buffer: Buffer): ImageType | null {
  if (buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return 'image/jpeg';
  }
  const PNG = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
  if (buffer.length >= 8 && PNG.every((byte, i) => buffer[i] === byte)) return 'image/png';
  if (
    buffer.length >= 12 &&
    buffer.toString('ascii', 0, 4) === 'RIFF' &&
    buffer.toString('ascii', 8, 12) === 'WEBP'
  ) {
    return 'image/webp';
  }
  return null;
}

export function assertValidImage(buffer: Buffer): ImageType {
  if (buffer.length > MAX_IMAGE_BYTES) {
    throw new AppError(413, 'FILE_TOO_LARGE', 'Image must be 5 MB or smaller');
  }
  const type = detectImageType(buffer);
  if (!type) throw new AppError(400, 'INVALID_FILE_TYPE', 'Image must be a JPEG, PNG or WebP file');
  return type;
}

function ensureConfigured(): void {
  if (!config.cloudinary) {
    throw new AppError(503, 'UPLOADS_NOT_CONFIGURED', 'Image uploads are not configured on this server');
  }
  cloudinary.config({
    cloud_name: config.cloudinary.cloudName,
    api_key: config.cloudinary.apiKey,
    api_secret: config.cloudinary.apiSecret,
    secure: true,
  });
}

/**
 * Validates and uploads an image as a public asset.
 * The incoming transformation caps size at 2000px and re-encodes the file,
 * which also strips EXIF metadata such as GPS location.
 */
export async function uploadImage(buffer: Buffer, folder: ImageFolder): Promise<ImageRef> {
  assertValidImage(buffer);
  ensureConfigured();

  const result = await new Promise<UploadApiResponse>((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      {
        folder: `happie/${folder}`,
        resource_type: 'image',
        type: 'upload', // public delivery
        overwrite: false,
        transformation: [{ width: 2000, height: 2000, crop: 'limit', quality: 'auto' }],
      },
      (error, response) => {
        if (error || !response) reject(error ?? new Error('Empty Cloudinary response'));
        else resolve(response);
      },
    );
    stream.end(buffer);
  }).catch((error: unknown) => {
    console.error('[cloudinary] upload failed:', error);
    throw new AppError(502, 'UPLOAD_FAILED', 'Image upload failed, please try again');
  });

  return { url: result.secure_url, publicId: result.public_id };
}

/** Deletes an asset. "not found" counts as success (already gone). */
export async function deleteImage(publicId: string): Promise<void> {
  ensureConfigured();
  const result = (await cloudinary.uploader.destroy(publicId, { invalidate: true })) as { result?: string };
  if (result.result !== 'ok' && result.result !== 'not found') {
    throw new Error(`Cloudinary destroy returned "${result.result ?? 'unknown'}" for ${publicId}`);
  }
}

/**
 * Best-effort deletion used after the database change has been saved:
 * failures are logged and returned, never thrown (an orphaned asset is
 * harmless; a page pointing at a deleted image is not).
 */
export async function deleteImagesSafely(publicIds: readonly string[]): Promise<string[]> {
  const failed: string[] = [];
  await Promise.all(
    publicIds.map(async (publicId) => {
      try {
        await deleteImage(publicId);
      } catch (error) {
        console.error('[cloudinary] delete failed:', publicId, error);
        failed.push(publicId);
      }
    }),
  );
  return failed;
}
