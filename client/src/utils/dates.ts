const IST = 'Asia/Kolkata'

/** Intl locale per UI language (Indian conventions). */
export const DATE_LOCALES = { en: 'en-IN', hi: 'hi-IN', mr: 'mr-IN' } as const

/** ISO string → value for <input type="datetime-local"> in the browser's local time. */
export function isoToLocalInput(iso: string | null | undefined): string {
  if (!iso) return ''
  const date = new Date(iso)
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`
}

/** <input type="datetime-local"> value (local time) → ISO string with offset. */
export function localInputToIso(value: string): string {
  return new Date(value).toISOString()
}

/** Event dates are always shown in India time, wherever the viewer is. */
export function formatDateTimeIST(iso: string, locale = 'en-IN'): string {
  return new Intl.DateTimeFormat(locale, {
    timeZone: IST,
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(new Date(iso))
}

export function formatDateIST(iso: string, locale = 'en-IN'): string {
  return new Intl.DateTimeFormat(locale, { timeZone: IST, dateStyle: 'medium' }).format(new Date(iso))
}
