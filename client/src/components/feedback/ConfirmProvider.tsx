import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { Button } from '../ui/Button'
import { cn } from '../ui/cn'
import { ConfirmContext, type ConfirmOptions } from './confirmContext'

interface Pending extends ConfirmOptions {
  resolve: (confirmed: boolean) => void
}

/**
 * Promise-based confirm dialog: `if (await confirm({...})) deleteIt()`.
 * Uses the native <dialog> element: showModal() gives focus trapping,
 * Escape to close and an inert background for free.
 */
export function ConfirmProvider({ children }: { children: ReactNode }) {
  const { t } = useTranslation()
  const dialogRef = useRef<HTMLDialogElement>(null)
  const [pending, setPending] = useState<Pending | null>(null)

  const confirm = useCallback(
    (options: ConfirmOptions) => new Promise<boolean>((resolve) => setPending({ ...options, resolve })),
    [],
  )

  useEffect(() => {
    const dialog = dialogRef.current
    if (pending && dialog && !dialog.open) dialog.showModal()
  }, [pending])

  const finish = (confirmed: boolean) => {
    pending?.resolve(confirmed)
    setPending(null)
    if (dialogRef.current?.open) dialogRef.current.close()
  }

  return (
    <ConfirmContext.Provider value={confirm}>
      {children}
      <dialog
        ref={dialogRef}
        aria-labelledby="confirm-title"
        aria-describedby="confirm-message"
        // Escape key fires "cancel".
        onCancel={(event) => {
          event.preventDefault()
          finish(false)
        }}
        className="m-auto w-[min(28rem,calc(100%-2rem))] rounded-xl p-0 shadow-xl backdrop:bg-black/40"
      >
        {pending && (
          <div className="p-6">
            <h2 id="confirm-title" className="text-lg font-semibold text-ink">
              {pending.title}
            </h2>
            <p id="confirm-message" className="mt-2 text-sm text-ink-muted">
              {pending.message}
            </p>
            <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <Button variant="ghost" onClick={() => finish(false)} autoFocus>
                {t('admin.common.cancel')}
              </Button>
              <Button
                onClick={() => finish(true)}
                className={cn(pending.tone === 'danger' && 'bg-red-700 hover:bg-red-800')}
              >
                {pending.confirmLabel}
              </Button>
            </div>
          </div>
        )}
      </dialog>
    </ConfirmContext.Provider>
  )
}
