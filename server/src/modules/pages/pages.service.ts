import { localize, type Lang } from '../../utils/translatable.js';
import { PAGE_KEYS, PageModel, type PageDoc, type PageKey } from './pages.model.js';

export interface PublicPage {
  key: string;
  sections: { key: string; heading: string; body: string }[];
  updatedAt: string;
}

export async function getPublishedPage(key: string, lang: Lang): Promise<PublicPage | null> {
  if (!isPageKey(key)) return null;
  const doc = await PageModel.findOne({ key, status: 'published' }).lean<PageDoc>();
  if (!doc) return null;
  return {
    key: doc.key,
    sections: doc.sections.map((section) => ({
      key: section.key,
      heading: localize(section.heading, lang),
      body: localize(section.body, lang),
    })),
    updatedAt: doc.updatedAt.toISOString(),
  };
}

function isPageKey(key: string): key is PageKey {
  return (PAGE_KEYS as readonly string[]).includes(key);
}
