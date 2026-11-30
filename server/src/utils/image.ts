import { Schema } from 'mongoose';

/** Cloudinary reference. publicId is kept so assets can be deleted later. */
export interface ImageRef {
  url: string;
  publicId: string;
}

export const imageSchema = new Schema<ImageRef>(
  {
    url: { type: String, required: true, trim: true },
    publicId: { type: String, required: true, trim: true },
  },
  { _id: false },
);

/** Public responses expose the URL only; publicId is an internal detail. */
export function toPublicImage(image: ImageRef | null | undefined): { url: string } | null {
  return image ? { url: image.url } : null;
}
