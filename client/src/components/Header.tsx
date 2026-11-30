import { useEffect, useState } from 'react'
import { Link, NavLink } from 'react-router'
import { useTranslation } from 'react-i18next'
import { Container } from './ui/Container'
import { ButtonLink } from './ui/Button'
import { cn } from './ui/cn'
import { NAV_ITEMS } from './navItems'

const MOBILE_MENU_ID = 'mobile-menu'

function navLinkClass({ isActive }: { isActive: boolean }) {
  return cn(
    'rounded-md px-3 py-2 text-sm font-medium transition-colors',
    isActive ? 'text-brand-700 bg-brand-50' : 'text-ink-muted hover:text-ink',
  )
}

export function Header() {
  const { t } = useTranslation()
  const [menuOpen, setMenuOpen] = useState(false)
  const closeMenu = () => setMenuOpen(false)

  useEffect(() => {
    if (!menuOpen) return
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setMenuOpen(false)
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [menuOpen])

  return (
    <header className="sticky top-0 z-40 border-b border-line bg-surface/95 backdrop-blur">
      <Container className="flex h-16 items-center justify-between gap-4">
        <Link to="/" className="text-lg font-bold text-brand-700" onClick={closeMenu}>
          {t('app.name')}
        </Link>

        <nav aria-label={t('nav.label')} className="hidden items-center gap-1 md:flex">
          {NAV_ITEMS.map((item) => (
            <NavLink key={item.to} to={item.to} end={item.to === '/'} className={navLinkClass}>
              {t(item.key)}
            </NavLink>
          ))}
          <ButtonLink to="/donate" size="sm" className="ml-2">
            {t('nav.donate')}
          </ButtonLink>
        </nav>

        <button
          type="button"
          className="inline-flex size-10 items-center justify-center rounded-md text-ink hover:bg-surface-muted md:hidden"
          aria-expanded={menuOpen}
          aria-controls={MOBILE_MENU_ID}
          aria-label={menuOpen ? t('nav.closeMenu') : t('nav.openMenu')}
          onClick={() => setMenuOpen((open) => !open)}
        >
          <svg aria-hidden="true" viewBox="0 0 24 24" className="size-6" fill="none" stroke="currentColor" strokeWidth="2">
            {menuOpen ? (
              <path strokeLinecap="round" d="M6 6l12 12M18 6L6 18" />
            ) : (
              <path strokeLinecap="round" d="M4 7h16M4 12h16M4 17h16" />
            )}
          </svg>
        </button>
      </Container>

      {menuOpen && (
        <nav id={MOBILE_MENU_ID} aria-label={t('nav.label')} className="border-t border-line md:hidden">
          <Container className="flex flex-col gap-1 py-3">
            {NAV_ITEMS.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === '/'}
                className={(state) => cn(navLinkClass(state), 'py-3 text-base')}
                onClick={closeMenu}
              >
                {t(item.key)}
              </NavLink>
            ))}
            <ButtonLink to="/donate" className="mt-2" onClick={closeMenu}>
              {t('nav.donate')}
            </ButtonLink>
          </Container>
        </nav>
      )}
    </header>
  )
}
