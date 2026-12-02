import { Link } from 'react-router'
import { useTranslation } from 'react-i18next'
import { Container } from './ui/Container'
import { usePublicSettings } from '../hooks/usePublicSettings'

// Computed once at load, not during render (keeps render pure).
const CURRENT_YEAR = new Date().getFullYear()

/**
 * Contact details and social links come from /settings/public (edited in
 * admin). Anything not configured is simply left out; nothing is invented.
 */
export function Footer() {
  const { t } = useTranslation()
  const settings = usePublicSettings().data
  const contact = settings?.contactDetails
  const social = settings?.socialLinks ?? []
  const hasContact = Boolean(contact?.email || contact?.phone || contact?.address)

  return (
    <footer className="mt-auto border-t border-line bg-surface-muted">
      <Container className="grid gap-8 py-10 text-sm text-ink-muted sm:grid-cols-2 lg:grid-cols-4">
        <div>
          <p className="font-semibold text-ink">{t('app.name')}</p>
          <p className="mt-2">{t('footer.about')}</p>
        </div>

        {hasContact && (
          <div>
            <h2 className="font-semibold text-ink">{t('footer.contactHeading')}</h2>
            <ul className="mt-2 space-y-1">
              {contact?.email && (
                <li>
                  <a href={`mailto:${contact.email}`} className="break-all hover:text-brand-700">
                    {contact.email}
                  </a>
                </li>
              )}
              {contact?.phone && (
                <li>
                  <a href={`tel:${contact.phone.replace(/\s+/g, '')}`} className="hover:text-brand-700">
                    {contact.phone}
                  </a>
                </li>
              )}
              {contact?.address && <li className="whitespace-pre-line">{contact.address}</li>}
            </ul>
          </div>
        )}

        {social.length > 0 && (
          <div>
            <h2 className="font-semibold text-ink">{t('footer.socialHeading')}</h2>
            <ul className="mt-2 space-y-1">
              {social.map((link) => (
                <li key={link.platform}>
                  <a href={link.url} target="_blank" rel="noopener noreferrer" className="hover:text-brand-700">
                    {t(`admin.settings.platforms.${link.platform}`)}
                  </a>
                </li>
              ))}
            </ul>
          </div>
        )}

        <div>
          <h2 className="font-semibold text-ink">{t('footer.linksHeading')}</h2>
          <ul className="mt-2 space-y-1">
            <li>
              <Link to="/privacy" className="hover:text-brand-700">
                {t('nav.privacy')}
              </Link>
            </li>
            <li>
              <Link to="/contact" className="hover:text-brand-700">
                {t('nav.contact')}
              </Link>
            </li>
          </ul>
        </div>
      </Container>
      <Container className="border-t border-line py-4 text-xs text-ink-muted">
        {t('footer.copyright', { year: CURRENT_YEAR })}
      </Container>
    </footer>
  )
}
