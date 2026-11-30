import { z } from 'zod'
import type { TFunction } from 'i18next'
import type { Translations, TranslationsInput } from '../types/admin'

export const EMPTY_TRANSLATIONS: Translations = { en: '', hi: '', mr: '' }

/** Form schema for a { en, hi, mr } field; mirrors the server's translatableInput. */
export function translationsSchema(t: TFunction, max: number, { required = true } = {}) {
  const tooLong = t('admin.validation.tooLong', { max })
  const en = z.string().trim().max(max, tooLong)
  return z.object({
    en: required ? en.min(1, t('admin.validation.englishRequired')) : en,
    hi: z.string().trim().max(max, tooLong),
    mr: z.string().trim().max(max, tooLong),
  })
}

/** Optional field: null when no English text was entered. */
export function optionalTranslations(value: Translations): TranslationsInput | null {
  return value.en.trim() ? value : null
}
