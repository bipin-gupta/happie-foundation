import { afterEach, describe, expect, it, vi } from 'vitest';
import { v2 } from 'cloudinary';
import { JPEG_BYTES, NOT_AN_IMAGE, PNG_BYTES, WEBP_BYTES } from '../test/fixtures.js';
import {
  MAX_IMAGE_BYTES,
  assertValidImage,
  deleteImage,
  deleteImagesSafely,
  detectImageType,
  uploadImage,
} from './cloudinary.js';

vi.mock('cloudinary', () => import('../test/cloudinaryMock.js'));

afterEach(() => {
  vi.clearAllMocks();
  vi.unstubAllEnvs();
  vi.resetModules();
});

describe('detectImageType', () => {
  it.each([
    [JPEG_BYTES, 'image/jpeg'],
    [PNG_BYTES, 'image/png'],
    [WEBP_BYTES, 'image/webp'],
    [NOT_AN_IMAGE, null],
    [Buffer.from('GIF89a'), null],
    [Buffer.alloc(0), null],
  ])('detects %#', (buffer, expected) => {
    expect(detectImageType(buffer)).toBe(expected);
  });
});

describe('assertValidImage', () => {
  it('rejects files over 5 MB', () => {
    const big = Buffer.concat([PNG_BYTES, Buffer.alloc(MAX_IMAGE_BYTES)]);
    expect(() => assertValidImage(big)).toThrow(expect.objectContaining({ status: 413, code: 'FILE_TOO_LARGE' }));
  });

  it('rejects non-images regardless of what the client claims', () => {
    expect(() => assertValidImage(NOT_AN_IMAGE)).toThrow(expect.objectContaining({ code: 'INVALID_FILE_TYPE' }));
  });
});

describe('uploadImage', () => {
  it('uploads to a public folder with a size-capping transformation', async () => {
    const image = await uploadImage(PNG_BYTES, 'events');

    expect(image.publicId).toMatch(/^happie\/events\//);
    expect(image.url).toMatch(/^https:\/\//);
    const [options] = vi.mocked(v2.uploader.upload_stream).mock.calls[0]!;
    expect(options).toMatchObject({
      folder: 'happie/events',
      type: 'upload',
      resource_type: 'image',
      transformation: [expect.objectContaining({ width: 2000, crop: 'limit' })],
    });
  });

  it('does not contact Cloudinary for an invalid file', async () => {
    await expect(uploadImage(NOT_AN_IMAGE, 'gallery')).rejects.toMatchObject({ code: 'INVALID_FILE_TYPE' });
    expect(v2.uploader.upload_stream).not.toHaveBeenCalled();
  });

  it('maps Cloudinary failures to 502 UPLOAD_FAILED', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.mocked(v2.uploader.upload_stream).mockImplementationOnce(((_o: unknown, cb: (e: unknown) => void) => ({
      end: () => cb(new Error('boom')),
    })) as unknown as typeof v2.uploader.upload_stream);
    await expect(uploadImage(PNG_BYTES, 'gallery')).rejects.toMatchObject({ status: 502, code: 'UPLOAD_FAILED' });
  });

  it('returns 503 when Cloudinary is not configured', async () => {
    vi.stubEnv('CLOUDINARY_CLOUD_NAME', undefined);
    vi.stubEnv('CLOUDINARY_API_KEY', undefined);
    vi.stubEnv('CLOUDINARY_API_SECRET', undefined);
    vi.resetModules();
    const fresh = await import('./cloudinary.js');
    await expect(fresh.uploadImage(PNG_BYTES, 'events')).rejects.toMatchObject({
      status: 503,
      code: 'UPLOADS_NOT_CONFIGURED',
    });
  });
});

describe('deleteImage / deleteImagesSafely', () => {
  it('treats "not found" as success', async () => {
    vi.mocked(v2.uploader.destroy).mockResolvedValueOnce({ result: 'not found' });
    await expect(deleteImage('happie/events/x')).resolves.toBeUndefined();
  });

  it('reports failures without throwing', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.mocked(v2.uploader.destroy).mockResolvedValueOnce({ result: 'ok' }).mockRejectedValueOnce(new Error('down'));
    await expect(deleteImagesSafely(['a', 'b'])).resolves.toEqual(['b']);
  });
});
