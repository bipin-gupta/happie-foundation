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

const optionalTranslation = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .optional()
    .transform((value) => (value ? value : undefined)); // "" means "no translation"

/** Admin input for a translatable field: English required, hi/mr optional. */
export function translatableInput(max: number) {
  return z.object({
    en: z.string().trim().min(1, 'English text is required').max(max),
    hi: optionalTranslation(max),
    mr: optionalTranslation(max),
  });
}

/** Admin output: all languages, blanks as empty strings so forms are easy to fill. */
export function toAdminTranslatable(value: Translatable): Required<Translatable>;
export function toAdminTranslatable(value: Translatable | null | undefined): Required<Translatable> | null;
export function toAdminTranslatable(value: Translatable | null | undefined): Required<Translatable> | null {
  if (!value) return null;
  return { en: value.en, hi: value.hi ?? '', mr: value.mr ?? '' };
}
