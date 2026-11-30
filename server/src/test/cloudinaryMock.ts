import { vi } from 'vitest';

/**
 * Replacement for the `cloudinary` package in tests:
 *   vi.mock('cloudinary', () => import('../test/cloudinaryMock.js'));
 * Nothing leaves the machine. Uploads return predictable ids.
 */
let counter = 0;

export const uploader = {
  upload_stream: vi.fn(
    (
      options: { folder: string },
      callback: (error: unknown, result?: { secure_url: string; public_id: string }) => void,
    ) => ({
      end: () => {
        counter += 1;
        const publicId = `${options.folder}/test-${counter}`;
        callback(null, { secure_url: `https://res.cloudinary.test/${publicId}.jpg`, public_id: publicId });
      },
    }),
  ),
  destroy: vi.fn(async () => ({ result: 'ok' })),
};

export const v2 = { config: vi.fn(), uploader };
export default { v2 };
