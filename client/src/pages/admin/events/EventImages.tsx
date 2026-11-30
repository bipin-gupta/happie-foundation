import { useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Button } from '../../../components/ui/Button'
import { ImageUpload } from '../../../components/admin/ImageUpload'
import { adminApi } from '../../../services/admin/adminApi'
import { useToast } from '../../../hooks/useToast'
import { useConfirm } from '../../../hooks/useConfirm'
import { IMAGE_ACCEPT_ATTR, imageFileProblem } from '../../../utils/files'
import type { AdminEvent } from '../../../types/admin'

export const MAX_EVENT_GALLERY_IMAGES = 10

/** Cover + up to 10 gallery images. Every change returns the updated event. */
export function EventImages({ event, onChange }: { event: AdminEvent; onChange: (event: AdminEvent) => void }) {
  const { t } = useTranslation()
  const toast = useToast()
  const confirm = useConfirm()
  const inputRef = useRef<HTMLInputElement>(null)
  const [busy, setBusy] = useState(false)
  const remaining = MAX_EVENT_GALLERY_IMAGES - event.gallery.length

  const confirmRemoval = () =>
    confirm({
      title: t('admin.events.removeImageTitle'),
      message: t('admin.events.removeImageMessage'),
      confirmLabel: t('admin.upload.remove'),
      tone: 'danger',
    })

  async function addImages(files: FileList | null) {
    if (!files?.length) return
    const selected = Array.from(files).slice(0, remaining)
    if (files.length > remaining) toast.error(t('admin.events.galleryLimit', { max: MAX_EVENT_GALLERY_IMAGES }))
    setBusy(true)
    let failed = 0
    // One request per file, in order, so a single bad file doesn't sink the batch.
    for (const file of selected) {
      if (imageFileProblem(file)) {
        failed++
        continue
      }
      try {
        onChange(await adminApi.events.addGalleryImage(event.id, file))
      } catch {
        failed++
      }
    }
    setBusy(false)
    if (inputRef.current) inputRef.current.value = ''
    if (failed) toast.error(t('admin.upload.someFailed', { count: failed }))
    else if (selected.length) toast.success(t('admin.upload.done', { count: selected.length }))
  }

  async function removeImage(publicId: string) {
    if (!(await confirmRemoval())) return
    try {
      onChange(await adminApi.events.removeGalleryImage(event.id, publicId))
      toast.success(t('admin.events.imageRemoved'))
    } catch {
      toast.error(t('admin.common.deleteError'))
    }
  }

  return (
    <div className="space-y-6">
      <ImageUpload
        label={t('admin.events.fields.cover')}
        imageUrl={event.coverImage?.url ?? null}
        hint={t('admin.upload.hint')}
        onUpload={async (file) => {
          onChange(await adminApi.events.uploadCover(event.id, file))
          toast.success(t('admin.events.coverSaved'))
        }}
        onRemove={async () => {
          if (await confirmRemoval()) {
            onChange(await adminApi.events.removeCover(event.id))
            toast.success(t('admin.events.imageRemoved'))
          }
        }}
      />

      <div>
        <div className="flex items-center justify-between gap-2">
          <span className="text-sm font-medium text-ink">
            {t('admin.events.fields.gallery', { count: event.gallery.length, max: MAX_EVENT_GALLERY_IMAGES })}
          </span>
          <input
            ref={inputRef}
            type="file"
            multiple
            accept={IMAGE_ACCEPT_ATTR}
            className="sr-only"
            aria-label={t('admin.events.addPhotos')}
            onChange={(e) => void addImages(e.target.files)}
          />
          <Button
            variant="secondary"
            size="sm"
            disabled={busy || remaining <= 0}
            onClick={() => inputRef.current?.click()}
          >
            {busy ? t('admin.upload.uploading') : t('admin.events.addPhotos')}
          </Button>
        </div>
        {event.gallery.length === 0 ? (
          <p className="mt-2 text-sm text-ink-muted">{t('admin.events.noPhotos')}</p>
        ) : (
          <ul className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3">
            {event.gallery.map((image, index) => (
              <li key={image.publicId} className="relative">
                <img
                  src={image.url}
                  alt={t('admin.events.photoAlt', { n: index + 1 })}
                  className="aspect-square w-full rounded-md object-cover"
                />
                <button
                  type="button"
                  className="absolute top-1 right-1 rounded bg-black/60 px-2 py-0.5 text-xs text-white hover:bg-black/80"
                  aria-label={t('admin.events.removePhoto', { n: index + 1 })}
                  onClick={() => void removeImage(image.publicId)}
                >
                  {t('admin.upload.remove')}
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  )
}
