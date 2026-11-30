import type { FieldErrors, FieldValues, Path, UseFormRegister } from 'react-hook-form'
import { useTranslation } from 'react-i18next'
import { TextAreaField, TextField } from './Field'

interface TranslatableFieldProps<T extends FieldValues> {
  /** Path to a { en, hi, mr } object in the form, e.g. "title" or "sections.0.body". */
  name: string
  label: string
  register: UseFormRegister<T>
  errors: FieldErrors<T>
  multiline?: boolean
  rows?: number
  hint?: string
}

/** Reads a nested error message like errors.sections[0].body.en.message. */
function errorAt(errors: unknown, path: string): string | undefined {
  const value = path.split('.').reduce<unknown>(
    (node, key) => (node && typeof node === 'object' ? (node as Record<string, unknown>)[key] : undefined),
    errors,
  )
  const message = value && typeof value === 'object' ? (value as { message?: unknown }).message : undefined
  return typeof message === 'string' ? message : undefined
}

/**
 * English input up front; Hindi and Marathi tucked into a collapsed
 * "Other languages (optional)" section (native <details>, no JS needed).
 */
export function TranslatableField<T extends FieldValues>({
  name,
  label,
  register,
  errors,
  multiline = false,
  rows,
  hint,
}: TranslatableFieldProps<T>) {
  const { t } = useTranslation()
  const id = name.replace(/\./g, '-')
  const Control = multiline ? TextAreaField : TextField
  const extra = multiline ? { rows } : {}

  return (
    <div>
      <Control
        id={`${id}-en`}
        label={label}
        hint={hint}
        error={errorAt(errors, `${name}.en`)}
        {...extra}
        {...register(`${name}.en` as Path<T>)}
      />
      <details className="mt-2 rounded-lg border border-line px-3 py-2">
        <summary className="cursor-pointer text-sm text-ink-muted">{t('admin.common.otherLanguages')}</summary>
        <div className="mt-3 space-y-3">
          <Control
            id={`${id}-hi`}
            label={t('admin.common.languageHi')}
            lang="hi"
            error={errorAt(errors, `${name}.hi`)}
            {...extra}
            {...register(`${name}.hi` as Path<T>)}
          />
          <Control
            id={`${id}-mr`}
            label={t('admin.common.languageMr')}
            lang="mr"
            error={errorAt(errors, `${name}.mr`)}
            {...extra}
            {...register(`${name}.mr` as Path<T>)}
          />
        </div>
      </details>
    </div>
  )
}
