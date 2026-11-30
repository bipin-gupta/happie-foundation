import { describe, expect, it } from 'vitest';
import { langQuerySchema, localize } from './translatable.js';

describe('localize', () => {
  const text = { en: 'Hello', hi: 'नमस्ते' };

  it('returns the requested language when present', () => {
    expect(localize(text, 'hi')).toBe('नमस्ते');
  });

  it('falls back to English when the language is missing', () => {
    expect(localize(text, 'mr')).toBe('Hello');
  });

  it('falls back to English when the translation is blank', () => {
    expect(localize({ en: 'Hello', hi: '   ' }, 'hi')).toBe('Hello');
  });

  it('returns English for en', () => {
    expect(localize(text, 'en')).toBe('Hello');
  });

  it('returns null for a missing value', () => {
    expect(localize(null, 'hi')).toBeNull();
    expect(localize(undefined, 'en')).toBeNull();
  });
});

describe('langQuerySchema', () => {
  it('defaults to en', () => {
    expect(langQuerySchema.parse({})).toEqual({ lang: 'en' });
  });

  it('rejects unsupported languages', () => {
    expect(langQuerySchema.safeParse({ lang: 'fr' }).success).toBe(false);
  });
});
