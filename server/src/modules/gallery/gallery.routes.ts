import { Router } from 'express';
import { validate } from '../../middleware/validate.js';
import { listGalleryQuerySchema, type ListGalleryQuery } from './gallery.schema.js';
import { listPublishedGallery } from './gallery.service.js';

export const galleryRouter = Router();

galleryRouter.get('/', validate({ query: listGalleryQuerySchema }), async (req, res) => {
  const query = req.query as unknown as ListGalleryQuery; // parsed by validate()
  res.json({ data: await listPublishedGallery(query) });
});
