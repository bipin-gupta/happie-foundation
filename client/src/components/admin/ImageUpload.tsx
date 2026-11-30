import { useId, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Button } from '../ui/Button'
import { IMAGE_ACCEPT_ATTR, imageFileProblem } from '../../utils/files'

interface ImageUploadProps {
  label: string
  /** Current image (server URL), if any. */
  imageUrl: string | null
  onUpload: (file: File) => Promise<unknown>
  onRemove?: () => Promise<unknown>
  disabled?: boolean
  hint?: string
}

/**
 * Single-image picker with preview. Shows a local preview immediately,
 * uploads, then switches to the server URL. Client-side type/size checks are
 * only for a friendly message; the server validates the real bytes.
 */
export function ImageUpload({ label, imageUrl, onUpload, onRemove, disabled, hint }: ImageUploadProps) {
  const { t } = useTranslation()
  const inputId = useId()
  const inputRef = useRef<HTMLInputElement>(null)
  const [preview, setPreview] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  async function handleFile(file: File | undefined) {
    if (!file) return
    setError(null)
    const problem = imageFileProblem(file)
    if (problem) {
      setError(t(problem === 'type' ? 'admin.upload.wrongType' : 'admin.upload.tooLarge'))
      return
    }
    const localUrl = URL.createObjectURL(file)
    setPreview(localUrl)
    setBusy(true)
    try {
      await onUpload(file)
    } catch {
      setError(t('admin.upload.failed'))
    } finally {
      setBusy(false)
      setPreview(null)
      URL.revokeObjectURL(localUrl)
      if (inputRef.current) inputRef.current.value = ''
    }
  }

  async function handleRemove() {
    if (!onRemove) return
    setBusy(true)
    try {
      await onRemove()
    } finally {
      setBusy(false)
    }
  }

  const shown = preview ?? imageUrl

  return (
    <div>
      <span className="block text-sm font-medium text-ink">{label}</span>
      <div className="mt-2 flex flex-col gap-3 sm:flex-row sm:items-start">
        <div className="flex aspect-[4/3] w-full max-w-[12rem] items-center justify-center overflow-hidden rounded-lg border border-dashed border-line bg-surface-muted">
          {shown ? (
            <img src={shown} alt={t('admin.upload.previewAlt', { label })} className="size-full object-cover" />
          ) : (
            <span className="px-2 text-center text-xs text-ink-muted">{t('admin.upload.none')}</span>
          )}
        </div>
        <div className="flex flex-wrap gap-2">
          <input
            ref={inputRef}
            id={inputId}
            type="file"
            accept={IMAGE_ACCEPT_ATTR}
            className="sr-only"
            disabled={disabled || busy}
            onChange={(event) => void handleFile(event.target.files?.[0])}
            aria-label={label}
          />
          <Button variant="secondary" size="sm" disabled={disabled || busy} onClick={() => inputRef.current?.click()}>
            {busy ? t('admin.upload.uploading') : imageUrl ? t('admin.upload.replace') : t('admin.upload.choose')}
          </Button>
          {imageUrl && onRemove && (
            <Button variant="ghost" size="sm" disabled={disabled || busy} onClick={() => void handleRemove()}>
              {t('admin.upload.remove')}
            </Button>
          )}
        </div>
      </div>
      {hint && !error && <p className="mt-1 text-xs text-ink-muted">{hint}</p>}
      {error && (
        <p role="alert" className="mt-1 text-sm text-red-700">
          {error}
        </p>
      )}
    </div>
  )
}
