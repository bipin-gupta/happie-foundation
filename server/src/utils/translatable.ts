import { Schema } from 'mongoose';
import { z } from 'zod';

export const LANGUAGES = ['en', 'hi', 'mr'] as const;
export type Lang = (typeof LANGUAGES)[number];

/** The one translation shape used everywhere (Blueprint §4, §7). */
export interface Translatable {
  en: string;
  hi?: string;
  mr?: string;
}

export const translatableSchema = new Schema<Translatable>(
  {
    en: { type: String, required: true, trim: true },
    hi: { type: String, trim: true },
    mr: { type: String, trim: true },
  },
  { _id: false },
);

/** Returns the requested language, falling back to English when missing or blank. */
export function localize(value: Translatable, lang: Lang): string;
export function localize(value: Translatable | null | undefined, lang: Lang): string | null;
export function localize(value: Translatable | null | undefined, lang: Lang): string | null {
  if (!value) return null;
  const translated = value[lang]?.trim();
  return translated ? translated : value.en;
}

export const langSchema = z.enum(LANGUAGES).default('en');
export const langQuerySchema = z.object({ lang: langSchema });
export type LangQuery = z.output<typeof langQuerySchema>;
