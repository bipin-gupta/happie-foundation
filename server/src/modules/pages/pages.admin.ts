import { Router } from 'express';
import { z } from 'zod';
import { validate } from '../../middleware/validate.js';
import { toAdminTranslatable, translatableInput, type Translatable } from '../../utils/translatable.js';
import { AUDIT_ACTIONS, auditAdmin } from '../audit/audit.service.js';
import { CONTENT_STATUSES, type ContentStatus } from '../events/events.model.js';
import { PAGE_KEYS, PageModel, type PageDoc } from './pages.model.js';

const pageKeyParamsSchema = z.object({ key: z.enum(PAGE_KEYS) });
type PageKeyParams = z.output<typeof pageKeyParamsSchema>;

const sectionKey = z
  .string()
  .trim()
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'use lowercase letters, numbers and hyphens')
  .max(50);

export const updatePageBodySchema = z.object({
  sections: z
    .array(
      z.object({
        key: sectionKey,
        heading: translatableInput(200),
        // Plain text; paragraphs are separated by blank lines. No HTML.
        body: translatableInput(20_000),
      }),
    )
    .max(30)
    .refine((sections) => new Set(sections.map((s) => s.key)).size === sections.length, {
      message: 'section keys must be unique',
    }),
  status: z.enum(CONTENT_STATUSES),
});
type UpdatePageBody = z.output<typeof updatePageBodySchema>;

export interface AdminPage {
  key: string;
  sections: { key: string; heading: Required<Translatable>; body: Required<Translatable> }[];
  status: ContentStatus;
  updatedAt: string | null;
}

function toAdminPage(key: string, doc: PageDoc | null): AdminPage {
  if (!doc) return { key, sections: [], status: 'draft', updatedAt: null };
  return {
    key: doc.key,
    sections: doc.sections.map((s) => ({
      key: s.key,
      heading: toAdminTranslatable(s.heading),
      body: toAdminTranslatable(s.body),
    })),
    status: doc.status,
    updatedAt: doc.updatedAt.toISOString(),
  };
}

export const adminPagesRouter = Router();

adminPagesRouter.get('/', async (_req, res) => {
  const docs = await PageModel.find().lean<PageDoc[]>();
  res.json({
    data: PAGE_KEYS.map((key) => {
      const doc = docs.find((d) => d.key === key) ?? null;
      return { key, status: doc?.status ?? 'draft', sections: doc?.sections.length ?? 0, updatedAt: doc?.updatedAt.toISOString() ?? null };
    }),
  });
});

/** A page that hasn't been created yet comes back empty (draft) so it can be edited. */
adminPagesRouter.get('/:key', validate({ params: pageKeyParamsSchema }), async (req, res) => {
  const { key } = req.params as PageKeyParams;
  res.json({ data: toAdminPage(key, await PageModel.findOne({ key }).lean<PageDoc>()) });
});

adminPagesRouter.put(
  '/:key',
  validate({ params: pageKeyParamsSchema, body: updatePageBodySchema }),
  async (req, res) => {
    const { key } = req.params as PageKeyParams;
    const { sections, status } = req.body as UpdatePageBody;
    const doc = await PageModel.findOneAndUpdate(
      { key },
      { $set: { sections, status } },
      { upsert: true, new: true, runValidators: true, setDefaultsOnInsert: true },
    ).lean<PageDoc>();
    await auditAdmin(req, {
      action: AUDIT_ACTIONS.pageUpdate,
      resource: 'page',
      resourceId: key,
      metadata: { sections: sections.length, status },
    });
    res.json({ data: toAdminPage(key, doc) });
  },
);
