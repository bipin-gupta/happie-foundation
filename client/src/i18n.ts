import i18n from 'i18next'
import { initReactI18next } from 'react-i18next'
import en from './locales/en/common.json'
import hi from './locales/hi/common.json'
import mr from './locales/mr/common.json'

export const SUPPORTED_LANGUAGES = ['en', 'hi', 'mr'] as const
export type Language = (typeof SUPPORTED_LANGUAGES)[number]
export const DEFAULT_LANGUAGE: Language = 'en'

const STORAGE_KEY = 'happie.language'

function isLanguage(value: unknown): value is Language {
  return SUPPORTED_LANGUAGES.includes(value as Language)
}

/** localStorage can throw (private mode, disabled storage), so never trust it. */
export function getStoredLanguage(): Language {
  try {
    const value = window.localStorage.getItem(STORAGE_KEY)
    return isLanguage(value) ? value : DEFAULT_LANGUAGE
  } catch {
    return DEFAULT_LANGUAGE
  }
}

export function storeLanguage(language: string): void {
  if (!isLanguage(language)) return
  try {
    window.localStorage.setItem(STORAGE_KEY, language)
  } catch {
    // Storage unavailable: the choice just won't persist.
  }
}

void i18n.use(initReactI18next).init({
  resources: {
    en: { common: en },
    hi: { common: hi },
    mr: { common: mr },
  },
  lng: getStoredLanguage(),
  fallbackLng: DEFAULT_LANGUAGE, // hi/mr are empty in v1, so every key falls back to English
  defaultNS: 'common',
  ns: ['common'],
  interpolation: { escapeValue: false }, // React already escapes output
  returnEmptyString: false,
})

i18n.on('languageChanged', (language) => {
  storeLanguage(language)
  document.documentElement.lang = language
})
document.documentElement.lang = i18n.language

export default i18n
