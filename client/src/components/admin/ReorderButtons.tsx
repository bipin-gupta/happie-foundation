import { useTranslation } from 'react-i18next'

interface ReorderButtonsProps {
  label: string
  index: number
  count: number
  onMove: (from: number, to: number) => void
  disabled?: boolean
}

/** Up/down buttons: work with touch and keyboard, no drag-and-drop library needed. */
export function ReorderButtons({ label, index, count, onMove, disabled }: ReorderButtonsProps) {
  const { t } = useTranslation()
  const base = 'inline-flex size-8 items-center justify-center rounded-md border border-line text-ink hover:bg-surface-muted disabled:opacity-40'
  return (
    <div className="flex gap-1">
      <button
        type="button"
        className={base}
        aria-label={t('admin.common.moveUp', { label })}
        disabled={disabled || index === 0}
        onClick={() => onMove(index, index - 1)}
      >
        ↑
      </button>
      <button
        type="button"
        className={base}
        aria-label={t('admin.common.moveDown', { label })}
        disabled={disabled || index === count - 1}
        onClick={() => onMove(index, index + 1)}
      >
        ↓
      </button>
    </div>
  )
}

