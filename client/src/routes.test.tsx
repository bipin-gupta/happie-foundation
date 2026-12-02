import { describe, expect, it, vi } from 'vitest'
import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { renderRoute } from './test/renderRoute'
import { mockSignedIn } from './test/mockApi'

const ROUTES: Array<[path: string, heading: string]> = [
  ['/', 'Welcome to Happie Foundation'],
  ['/about', 'About us'],
  ['/events', 'Events'],
  ['/events/annual-meetup', 'Event not available'], // default mock: API says 404
  ['/donate', 'Donate'],
  ['/volunteer', 'Volunteer'],
  ['/gallery', 'Gallery'],
  ['/contact', 'Contact us'],
  ['/privacy', 'Privacy policy'],
  ['/admin/login', 'Admin sign in'],
  ['/does-not-exist', 'Page not found'],
]

describe('routes', () => {
  it.each(ROUTES)('%s renders its page', async (path, heading) => {
    renderRoute(path)
    expect(await screen.findByRole('heading', { level: 1, name: heading })).toBeInTheDocument()
  })

  it('requests the event named in the URL', async () => {
    renderRoute('/events/annual-meetup')
    await screen.findByRole('heading', { name: 'Event not available' })
    const urls = vi.mocked(fetch).mock.calls.map(([input]) => String(input))
    expect(urls).toContain('/api/v1/events/annual-meetup?lang=en')
  })

  it('wraps public pages in the public layout and admin pages in the admin layout', async () => {
    const { unmount } = renderRoute('/about')
    expect(await screen.findByRole('contentinfo')).toBeInTheDocument() // footer
    unmount()

    mockSignedIn()
    renderRoute('/admin')
    expect(await screen.findByRole('navigation', { name: 'Admin navigation' })).toBeInTheDocument()
    expect(screen.queryByRole('contentinfo')).not.toBeInTheDocument()
  })

  it('/admin renders the dashboard when signed in', async () => {
    mockSignedIn()
    renderRoute('/admin')
    expect(await screen.findByRole('heading', { level: 1, name: 'Dashboard' })).toBeInTheDocument()
  })

  it('does not call /auth/me on public pages', async () => {
    renderRoute('/about')
    await screen.findByRole('heading', { name: 'About us' })
    const urls = vi.mocked(fetch).mock.calls.map(([input]) => String(input))
    expect(urls).not.toContain('/api/v1/auth/me')
  })

  it('renders the admin login page without the admin sidebar', async () => {
    renderRoute('/admin/login')
    await screen.findByRole('heading', { name: 'Admin sign in' })
    expect(screen.queryByRole('navigation', { name: 'Admin navigation' })).not.toBeInTheDocument()
  })
})

describe('header navigation', () => {
  const NAV: Array<[label: string, path: string, heading: string]> = [
    ['About', '/about', 'About us'],
    ['Events', '/events', 'Events'],
    ['Gallery', '/gallery', 'Gallery'],
    ['Volunteer', '/volunteer', 'Volunteer'],
    ['Contact', '/contact', 'Contact us'],
    ['Donate', '/donate', 'Donate'],
    ['Home', '/', 'Welcome to Happie Foundation'],
  ]

  it.each(NAV)('the "%s" link navigates to %s', async (label, path, heading) => {
    const user = userEvent.setup()
    const { router } = renderRoute(label === 'Home' ? '/about' : '/')

    const nav = await screen.findByRole('navigation', { name: 'Main navigation' })
    await user.click(within(nav).getByRole('link', { name: label }))

    expect(router.state.location.pathname).toBe(path)
    expect(await screen.findByRole('heading', { level: 1, name: heading })).toBeInTheDocument()
  })

  it('marks the current page link as active', async () => {
    renderRoute('/gallery')
    const nav = await screen.findByRole('navigation', { name: 'Main navigation' })
    expect(within(nav).getByRole('link', { name: 'Gallery' })).toHaveAttribute('aria-current', 'page')
    expect(within(nav).getByRole('link', { name: 'Home' })).not.toHaveAttribute('aria-current')
  })

  it('footer privacy link navigates', async () => {
    const user = userEvent.setup()
    const { router } = renderRoute('/')
    const footer = await screen.findByRole('contentinfo')
    await user.click(within(footer).getByRole('link', { name: 'Privacy' }))
    expect(router.state.location.pathname).toBe('/privacy')
  })
})
