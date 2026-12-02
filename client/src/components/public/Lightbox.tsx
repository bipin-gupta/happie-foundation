import { useEffect, useRef } from 'react'
import { useTranslation } from 'react-i18next'
import { cloudinaryUrl, IMAGE_SIZES } from '../../utils/cloudinary'

export interface LightboxImage {
  url: string
  alt: string
}

interface LightboxProps {
  images: LightboxImage[]
  /** Index of the open image, or null when closed. */
  index: number | null
  onChange: (index: number | null) => void
}

/** Full-screen image viewer on a native <dialog>: Escape closes, arrow keys move. */
export function Lightbox({ images, index, onChange }: LightboxProps) {
  const { t } = useTranslation()
  const ref = useRef<HTMLDialogElement>(null)
  const image = index === null ? undefined : images[index]

  useEffect(() => {
    const dialog = ref.current
    if (!dialog) return
    if (image && !dialog.open) dialog.showModal()
    if (!image && dialog.open) dialog.close()
  }, [image])

  const go = (step: number) => {
    if (index === null) return
    onChange((index + step + images.length) % images.length)
  }

  return (
    <dialog
      ref={ref}
      aria-label={image ? image.alt : t('public.lightbox.label')}
      onCancel={(e) => {
        e.preventDefault()
        onChange(null)
      }}
      onKeyDown={(e) => {
        if (e.key === 'ArrowRight') go(1)
        if (e.key === 'ArrowLeft') go(-1)
      }}
      className="m-auto max-h-dvh w-full max-w-5xl bg-transparent p-2 backdrop:bg-black/85"
    >
      {image && index !== null && (
        <figure className="flex flex-col items-center gap-3">
          <img
            src={cloudinaryUrl(image.url, IMAGE_SIZES.full)}
            alt={image.alt}
            className="max-h-[75dvh] w-auto max-w-full rounded-lg object-contain"
          />
          <figcaption className="text-center text-sm text-white">
            {image.alt} · {t('public.lightbox.position', { n: index + 1, total: images.length })}
          </figcaption>
          <div className="flex gap-2">
            {images.length > 1 && (
              <button type="button" className="rounded-md bg-white/15 px-4 py-2 text-white hover:bg-white/25" onClick={() => go(-1)}>
                {t('public.lightbox.previous')}
              </button>
            )}
            <button type="button" className="rounded-md bg-white/15 px-4 py-2 text-white hover:bg-white/25" onClick={() => onChange(null)}>
              {t('public.lightbox.close')}
            </button>
            {images.length > 1 && (
              <button type="button" className="rounded-md bg-white/15 px-4 py-2 text-white hover:bg-white/25" onClick={() => go(1)}>
                {t('public.lightbox.next')}
              </button>
            )}
          </div>
        </figure>
      )}
    </dialog>
  )
}
