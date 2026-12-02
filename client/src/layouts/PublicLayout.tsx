import { useEffect } from 'react'
import { Outlet } from 'react-router'
import { useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { Header } from '../components/Header'
import { Footer } from '../components/Footer'
import { publicKeys } from '../services/publicApi'

export function PublicLayout() {
  const { t } = useTranslation()
  const queryClient = useQueryClient()

  // Entering the public site (e.g. "View site" from admin) marks cached public
  // data stale, so changes just made in admin show immediately.
  useEffect(() => {
    void queryClient.invalidateQueries({ queryKey: publicKeys.all })
  }, [queryClient])

  return (
    <div className="flex min-h-dvh flex-col">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:z-50 focus:rounded focus:bg-surface focus:px-3 focus:py-2"
      >
        {t('app.skipToContent')}
      </a>
      <Header />
      <main id="main" className="flex-1 py-10 sm:py-14">
        <Outlet />
      </main>
      <Footer />
    </div>
  )
}
