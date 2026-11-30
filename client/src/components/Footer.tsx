import { Link } from 'react-router'
import { useTranslation } from 'react-i18next'
import { Container } from './ui/Container'

// TODO(M4): replace with settings.socialLinks from the API.
const SOCIAL_LINKS = [
  { key: 'footer.social.facebook', href: '#' },
  { key: 'footer.social.instagram', href: '#' },
  { key: 'footer.social.youtube', href: '#' },
] as const

// Computed once at load, not during render (keeps render pure).
const CURRENT_YEAR = new Date().getFullYear()

export function Footer() {
  const { t } = useTranslation()

  return (
    <footer className="mt-auto border-t border-line bg-surface-muted">
      <Container className="grid gap-8 py-10 text-sm text-ink-muted sm:grid-cols-2 lg:grid-cols-4">
        <div>
          <p className="font-semibold text-ink">{t('app.name')}</p>
          <p className="mt-2">{t('footer.about')}</p>
        </div>

        {/* TODO(M4): contact details come from settings.contactDetails. */}
        <div>
          <h2 className="font-semibold text-ink">{t('footer.contactHeading')}</h2>
          <ul className="mt-2 space-y-1">
            <li>{t('footer.email')}</li>
            <li>{t('footer.phone')}</li>
            <li>{t('footer.address')}</li>
          </ul>
        </div>

        <div>
          <h2 className="font-semibold text-ink">{t('footer.socialHeading')}</h2>
          <ul className="mt-2 space-y-1">
            {SOCIAL_LINKS.map((link) => (
              <li key={link.key}>
                <a href={link.href} className="hover:text-brand-700">
                  {t(link.key)}
                </a>
              </li>
            ))}
          </ul>
        </div>

        <div>
          <h2 className="font-semibold text-ink">{t('footer.linksHeading')}</h2>
          <ul className="mt-2 space-y-1">
            <li><Link to="/privacy" className="hover:text-brand-700">{t('nav.privacy')}</Link></li>
            <li><Link to="/contact" className="hover:text-brand-700">{t('nav.contact')}</Link></li>
          </ul>
        </div>
      </Container>
      <Container className="border-t border-line py-4 text-xs text-ink-muted">
        {t('footer.copyright', { year: CURRENT_YEAR })}
      </Container>
    </footer>
  )
}
