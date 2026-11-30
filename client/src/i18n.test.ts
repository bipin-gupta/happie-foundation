import { afterEach, describe, expect, it, vi } from 'vitest'
import i18n, { getStoredLanguage, storeLanguage } from './i18n'

describe('language storage', () => {
  afterEach(() => {
    window.localStorage.clear()
  })

  it('defaults to en when nothing is stored', () => {
    expect(getStoredLanguage()).toBe('en')
  })

  it('returns a stored supported language', () => {
    storeLanguage('mr')
    expect(getStoredLanguage()).toBe('mr')
  })

  it('ignores unsupported stored values', () => {
    window.localStorage.setItem('happie.language', 'fr')
    expect(getStoredLanguage()).toBe('en')
  })

  it('falls back to en when localStorage throws', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('SecurityError')
    })
    expect(getStoredLanguage()).toBe('en')
  })

  it('does not throw when saving fails', () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('QuotaExceededError')
    })
    expect(() => storeLanguage('hi')).not.toThrow()
  })

  it('falls back to English text for empty hi/mr locales', async () => {
    await i18n.changeLanguage('hi')
    expect(i18n.t('nav.home')).toBe('Home')
    await i18n.changeLanguage('en')
  })
})
