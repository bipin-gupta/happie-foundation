import { useTranslation } from 'react-i18next'
import { SUPPORTED_LANGUAGES, type Language } from '../i18n'

export type Lang = Language

/**
 * The language the visitor chose, for the API's ?lang= parameter.
 * Deliberately i18n.language, not resolvedLanguage: while the hi/mr UI files
 * are empty, resolvedLanguage falls back to "en", but the API may still have
 * Hindi/Marathi content (and falls back to English itself when it doesn't).
 */
export function useLang(): Lang {
  const { i18n } = useTranslation()
  const lang = (i18n.language || 'en').split('-')[0]!
  return (SUPPORTED_LANGUAGES as readonly string[]).includes(lang) ? (lang as Lang) : 'en'
}
