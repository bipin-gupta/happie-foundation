import { Router } from 'express';
import { z } from 'zod';
import { validate } from '../../middleware/validate.js';
import { parseJsonField, requireFile, singleImage } from '../../middleware/upload.js';
import { AppError } from '../../utils/AppError.js';
import { toAdminTranslatable, translatableInput, type Translatable } from '../../utils/translatable.js';
import {
  idParamsSchema,
  objectIdSchema,
  reorderBodySchema,
  type IdParams,
  type ReorderBody,
} from '../../utils/objectId.js';
import { applyOrder } from '../../utils/reorder.js';
import type { ImageRef } from '../../utils/image.js';
import { deleteImagesSafely, uploadImage } from '../../integrations/cloudinary.js';
import { AUDIT_ACTIONS, auditAdmin } from '../audit/audit.service.js';
import { CONTENT_STATUSES, EventModel, type ContentStatus } from '../events/events.model.js';
import { GalleryItemModel, type GalleryItemDoc } from './gallery.model.js';

// ---- schemas ---------------------------------------------------------------

const galleryFields = {
  title: translatableInput(200),
  category: z.string().trim().toLowerCase().max(50).nullable().optional(),
  eventId: objectIdSchema.nullable().optional(),
  status: z.enum(CONTENT_STATUSES).optional(),
};

/** Metadata sent alongside the upload (multipart "data" field). Title defaults to the file name. */
const createGalleryDataSchema = z.object({ ...galleryFields, title: galleryFields.title.optional() });
export const updateGalleryBodySchema = z
  .object(galleryFields)
  .partial()
  .strict()
  .refine((value) => Object.keys(value).length > 0, 'Provide at least one field to update');
type UpdateGalleryBody = z.output<typeof updateGalleryBodySchema>;

// ---- service ---------------------------------------------------------------

export interface AdminGalleryItem {
  id: string;
  title: Required<Translatable>;
  image: ImageRef;
  category: string | null;
  eventId: string | null;
  displayOrder: number;
  status: ContentStatus;
  createdAt: string;
}

function toAdminGalleryItem(doc: GalleryItemDoc): AdminGalleryItem {
  return {
    id: doc._id.toString(),
    title: toAdminTranslatable(doc.title),
    image: { url: doc.image.url, publicId: doc.image.publicId },
    category: doc.category ?? null,
    eventId: doc.eventId ? doc.eventId.toString() : null,
    displayOrder: doc.displayOrder,
    status: doc.status,
    createdAt: doc.createdAt.toISOString(),
  };
}

async function assertEventExists(eventId: string | null | undefined) {
  if (eventId && !(await EventModel.exists({ _id: eventId }))) {
    throw new AppError(400, 'VALIDATION_ERROR', 'eventId does not match an event');
  }
}

/** "beach-cleanup_2026.jpg" → "beach cleanup 2026" */
function titleFromFileName(name: string): string {
  const base = name.replace(/\.[^.]+$/, '').replace(/[-_]+/g, ' ').trim();
  return (base || 'Untitled photo').slice(0, 200);
}

// ---- routes ----------------------------------------------------------------

export const adminGalleryRouter = Router();

adminGalleryRouter.get('/', async (_req, res) => {
  const docs = await GalleryItemModel.find().sort({ displayOrder: 1, createdAt: -1 }).lean<GalleryItemDoc[]>();
  res.json({ data: docs.map(toAdminGalleryItem) });
});

adminGalleryRouter.post('/', singleImage(), async (req, res) => {
  const file = requireFile(req);
  const parsed = createGalleryDataSchema.safeParse(parseJsonField(req));
  if (!parsed.success) {
    throw new AppError(400, 'VALIDATION_ERROR', 'Request validation failed', parsed.error.issues);
  }
  const data = parsed.data;
  await assertEventExists(data.eventId);

  const image = await uploadImage(file.buffer, 'gallery');
  const last = await GalleryItemModel.findOne().sort({ displayOrder: -1 }).lean<GalleryItemDoc>();
  const item = await GalleryItemModel.create({
    title: data.title ?? { en: titleFromFileName(file.originalname) },
    image,
    category: data.category ?? null,
    eventId: data.eventId ?? null,
    status: data.status ?? 'published',
    displayOrder: last ? last.displayOrder + 1 : 0,
  });
  await auditAdmin(req, {
    action: AUDIT_ACTIONS.galleryCreate,
    resource: 'gallery',
    resourceId: item._id.toString(),
    metadata: { publicId: image.publicId },
  });
  res.status(201).json({ data: toAdminGalleryItem(item.toObject()) });
});

// Registered before "/:id" routes so "order" isn't treated as an id.
adminGalleryRouter.put('/order', validate({ body: reorderBodySchema }), async (req, res) => {
  const { ids } = req.body as ReorderBody;
  await applyOrder(GalleryItemModel, ids, 'displayOrder');
  await auditAdmin(req, { action: AUDIT_ACTIONS.galleryReorder, resource: 'gallery', metadata: { count: ids.length } });
  const docs = await GalleryItemModel.find().sort({ displayOrder: 1 }).lean<GalleryItemDoc[]>();
  res.json({ data: docs.map(toAdminGalleryItem) });
});

adminGalleryRouter.patch(
  '/:id',
  validate({ params: idParamsSchema, body: updateGalleryBodySchema }),
  async (req, res) => {
    const { id } = req.params as IdParams;
    const body = req.body as UpdateGalleryBody;
    await assertEventExists(body.eventId);
    const item = await GalleryItemModel.findById(id);
    if (!item) throw new AppError(404, 'NOT_FOUND', 'Gallery item not found');
    item.set(body);
    const changed = item.modifiedPaths().filter((path) => !path.includes('.'));
    await item.save();
    await auditAdmin(req, {
      action: AUDIT_ACTIONS.galleryUpdate,
      resource: 'gallery',
      resourceId: id,
      metadata: { fields: changed },
    });
    res.json({ data: toAdminGalleryItem(item.toObject()) });
  },
);

adminGalleryRouter.delete('/:id', validate({ params: idParamsSchema }), async (req, res) => {
  const { id } = req.params as IdParams;
  const item = await GalleryItemModel.findByIdAndDelete(id).lean<GalleryItemDoc>();
  if (!item) throw new AppError(404, 'NOT_FOUND', 'Gallery item not found');
  const failedAssetDeletes = await deleteImagesSafely([item.image.publicId]);
  await auditAdmin(req, {
    action: AUDIT_ACTIONS.galleryDelete,
    resource: 'gallery',
    resourceId: id,
    metadata: { publicId: item.image.publicId, failedAssetDeletes },
  });
  res.status(204).end();
});
