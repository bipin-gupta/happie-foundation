import { Router } from 'express';
import { validate } from '../../middleware/validate.js';
import { requireFile, singleImage } from '../../middleware/upload.js';
import { idParamsSchema, type IdParams } from '../../utils/objectId.js';
import { AUDIT_ACTIONS, auditAdmin } from '../audit/audit.service.js';
import {
  createEventBodySchema,
  eventGalleryImageParamsSchema,
  eventStatusBodySchema,
  listAdminEventsQuerySchema,
  updateEventBodySchema,
  type CreateEventBody,
  type EventGalleryImageParams,
  type EventStatusBody,
  type ListAdminEventsQuery,
  type UpdateEventBody,
} from './events.admin.schema.js';
import {
  addEventGalleryImage,
  createEvent,
  deleteEvent,
  getAdminEvent,
  listAdminEvents,
  removeEventCover,
  removeEventGalleryImage,
  setEventCover,
  setEventStatus,
  updateEvent,
} from './events.admin.service.js';

// Casts below are safe: validate() has already replaced params/query/body with parsed values.
export const adminEventsRouter = Router();
const withId = validate({ params: idParamsSchema });

adminEventsRouter.get('/', validate({ query: listAdminEventsQuerySchema }), async (req, res) => {
  res.json({ data: await listAdminEvents(req.query as unknown as ListAdminEventsQuery) });
});

adminEventsRouter.get('/:id', withId, async (req, res) => {
  res.json({ data: await getAdminEvent((req.params as IdParams).id) });
});

adminEventsRouter.post('/', validate({ body: createEventBodySchema }), async (req, res) => {
  const event = await createEvent(req.body as CreateEventBody);
  await auditAdmin(req, {
    action: AUDIT_ACTIONS.eventCreate,
    resource: 'event',
    resourceId: event.id,
    metadata: { slug: event.slug, status: event.status },
  });
  res.status(201).json({ data: event });
});

adminEventsRouter.patch(
  '/:id',
  validate({ params: idParamsSchema, body: updateEventBodySchema }),
  async (req, res) => {
    const { id } = req.params as IdParams;
    const { event, changed } = await updateEvent(id, req.body as UpdateEventBody);
    await auditAdmin(req, {
      action: AUDIT_ACTIONS.eventUpdate,
      resource: 'event',
      resourceId: id,
      metadata: { fields: changed },
    });
    res.json({ data: event });
  },
);

adminEventsRouter.patch(
  '/:id/status',
  validate({ params: idParamsSchema, body: eventStatusBodySchema }),
  async (req, res) => {
    const { id } = req.params as IdParams;
    const { status } = req.body as EventStatusBody;
    const event = await setEventStatus(id, status);
    await auditAdmin(req, { action: AUDIT_ACTIONS.eventStatus, resource: 'event', resourceId: id, metadata: { status } });
    res.json({ data: event });
  },
);

adminEventsRouter.delete('/:id', withId, async (req, res) => {
  const { id } = req.params as IdParams;
  const result = await deleteEvent(id);
  await auditAdmin(req, { action: AUDIT_ACTIONS.eventDelete, resource: 'event', resourceId: id, metadata: result });
  res.status(204).end();
});

adminEventsRouter.put('/:id/cover', withId, singleImage(), async (req, res) => {
  const { id } = req.params as IdParams;
  const { event, failedAssetDeletes } = await setEventCover(id, requireFile(req).buffer);
  await auditAdmin(req, {
    action: AUDIT_ACTIONS.eventCoverUpload,
    resource: 'event',
    resourceId: id,
    metadata: { publicId: event.coverImage?.publicId, failedAssetDeletes },
  });
  res.json({ data: event });
});

adminEventsRouter.delete('/:id/cover', withId, async (req, res) => {
  const { id } = req.params as IdParams;
  const { event, publicId, failedAssetDeletes } = await removeEventCover(id);
  await auditAdmin(req, {
    action: AUDIT_ACTIONS.eventCoverRemove,
    resource: 'event',
    resourceId: id,
    metadata: { publicId, failedAssetDeletes },
  });
  res.json({ data: event });
});

adminEventsRouter.post('/:id/gallery', withId, singleImage(), async (req, res) => {
  const { id } = req.params as IdParams;
  const { event, image } = await addEventGalleryImage(id, requireFile(req).buffer);
  await auditAdmin(req, {
    action: AUDIT_ACTIONS.eventGalleryAdd,
    resource: 'event',
    resourceId: id,
    metadata: { publicId: image.publicId },
  });
  res.status(201).json({ data: event });
});

adminEventsRouter.delete(
  '/:id/gallery/:publicId',
  validate({ params: eventGalleryImageParamsSchema }),
  async (req, res) => {
    const { id, publicId } = req.params as EventGalleryImageParams;
    const { event, failedAssetDeletes } = await removeEventGalleryImage(id, publicId);
    await auditAdmin(req, {
      action: AUDIT_ACTIONS.eventGalleryRemove,
      resource: 'event',
      resourceId: id,
      metadata: { publicId, failedAssetDeletes },
    });
    res.json({ data: event });
  },
);
