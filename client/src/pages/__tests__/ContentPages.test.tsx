import { describe, expect, it } from 'vitest'
import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { renderRoute } from '../../test/renderRoute'
import i18n from '../../i18n'
import { apiError, json, mockApi } from '../../test/mockApi'
import { page, photo, settings, summary } from '../../test/publicFixtures'

const pageData = (key: string, sections: Array<[string, string]>) => ({
  key,
  updatedAt: '2026-11-01T00:00:00.000Z',
  sections: sections.map(([heading, body], i) => ({ key: `s${i}`, heading, body })),
})

describe('home page', () => {
  it('shows home sections and the next three upcoming events', async () => {
    const fetchMock = mockApi({
      'GET /api/v1/pages/home': () => json({ data: pageData('home', [['Our mission', 'We help.']]) }),
      'GET /api/v1/events': () => json({ data: page([summary(1), summary(2), summary(3)]) }),
    })
    renderRoute('/')

    expect(await screen.findByRole('heading', { name: 'Our mission' })).toBeInTheDocument()
    expect(await screen.findAllByRole('article')).toHaveLength(3)
    expect(fetchMock.mock.calls.map(([u]) => String(u))).toContain('/api/v1/events?status=upcoming&page=1&limit=3&lang=en')
  })

  it('still works when the home page content is not published yet', async () => {
    mockApi({ 'GET /api/v1/pages/home': () => apiError(404, 'NOT_FOUND'), 'GET /api/v1/events': () => json({ data: page([]) }) })
    renderRoute('/')
    expect(await screen.findByText('This page is being prepared. Please check back soon.')).toBeInTheDocument()
    expect(await screen.findByText('No upcoming events right now. Please check back soon.')).toBeInTheDocument()
  })
})

describe.each([
  ['/about', 'about', 'About us'],
  ['/privacy', 'privacy', 'Privacy policy'],
])('%s', (path, key, title) => {
  it('renders published sections as paragraphs', async () => {
    mockApi({ [`GET /api/v1/pages/${key}`]: () => json({ data: pageData(key, [['Heading A', 'Para one.\n\nPara two.']]) }) })
    renderRoute(path)

    expect(screen.getByRole('heading', { level: 1, name: title })).toBeInTheDocument()
    const section = (await screen.findByRole('heading', { name: 'Heading A' })).closest('section')!
    expect(within(section).getAllByText(/Para (one|two)\./)).toHaveLength(2)
  })

  it('shows a friendly message when not published', async () => {
    mockApi({ [`GET /api/v1/pages/${key}`]: () => apiError(404, 'NOT_FOUND') })
    renderRoute(path)
    expect(await screen.findByText('This page is being prepared. Please check back soon.')).toBeInTheDocument()
  })
})

describe('gallery page', () => {
  it('filters photos by category and opens the lightbox', async () => {
    mockApi({
      'GET /api/v1/gallery': () =>
        json({ data: [photo('p1', 'Planting', 'events'), photo('p2', 'Team', 'general'), photo('p3', 'Drive', 'events')] }),
    })
    const user = userEvent.setup()
    renderRoute('/gallery')

    expect(await screen.findAllByRole('button', { name: /Open photo/ })).toHaveLength(3)
    await user.click(screen.getByRole('button', { name: 'events' }))
    expect(screen.getAllByRole('button', { name: /Open photo/ })).toHaveLength(2)
    expect(screen.queryByRole('button', { name: 'Open photo: Team' })).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Open photo: Drive' }))
    expect(await screen.findByRole('dialog', { name: 'Drive' })).toBeInTheDocument()
  })

  it('shows an empty state', async () => {
    mockApi({ 'GET /api/v1/gallery': () => json({ data: [] }) })
    renderRoute('/gallery')
    expect(await screen.findByText('No photos yet. Please check back soon.')).toBeInTheDocument()
  })
})

describe('footer', () => {
  it('shows contact details and social links from settings', async () => {
    mockApi({
      'GET /api/v1/settings/public': () =>
        json({
          data: settings({
            socialLinks: [{ platform: 'instagram', url: 'https://social.example/test' }],
            contactDetails: { email: 'hello@example.org', phone: '000 000', address: 'Somewhere' },
          }),
        }),
    })
    renderRoute('/about')
    const footer = await screen.findByRole('contentinfo')

    expect(await within(footer).findByRole('link', { name: 'hello@example.org' })).toHaveAttribute('href', 'mailto:hello@example.org')
    expect(within(footer).getByRole('link', { name: '000 000' })).toHaveAttribute('href', 'tel:000000')
    const instagram = within(footer).getByRole('link', { name: 'Instagram' })
    expect(instagram).toHaveAttribute('href', 'https://social.example/test')
    expect(instagram).toHaveAttribute('rel', 'noopener noreferrer')
  })

  it('leaves out anything that is not configured (nothing invented)', async () => {
    mockApi({ 'GET /api/v1/settings/public': () => apiError(404, 'NOT_FOUND') })
    renderRoute('/about')
    const footer = await screen.findByRole('contentinfo')
    expect(within(footer).queryByRole('heading', { name: 'Contact' })).not.toBeInTheDocument()
    expect(within(footer).queryByRole('heading', { name: 'Follow us' })).not.toBeInTheDocument()
    expect(within(footer).getByRole('link', { name: 'Privacy' })).toBeInTheDocument()
  })
})

describe('language', () => {
  it('requests content in the current language', async () => {
    const fetchMock = mockApi({ 'GET /api/v1/pages/about': () => json({ data: pageData('about', []) }) })
    await i18n.changeLanguage('hi')
    try {
      renderRoute('/about')
      await screen.findByText('This page is being prepared. Please check back soon.')
      expect(fetchMock.mock.calls.map(([u]) => String(u))).toContain('/api/v1/pages/about?lang=hi')
    } finally {
      await i18n.changeLanguage('en')
    }
  })
})
