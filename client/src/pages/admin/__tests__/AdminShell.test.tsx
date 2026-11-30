import { describe, expect, it } from 'vitest'
import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { renderRoute } from '../../../test/renderRoute'
import { apiError, json, mockSignedIn } from '../../../test/mockApi'

const stats = {
  events: { total: 5, published: 3, draft: 2, upcoming: 1 },
  gallery: { total: 12, published: 10 },
  faqs: { total: 4, published: 4 },
}

describe('admin dashboard and shell', () => {
  it('shows content counts', async () => {
    mockSignedIn({ 'GET /api/v1/admin/stats': () => json({ data: stats }) })
    renderRoute('/admin')

    expect(await screen.findByText('3 published · 2 draft · 1 upcoming')).toBeInTheDocument()
    expect(screen.getByText('12')).toBeInTheDocument()
    expect(screen.getByText('10 published')).toBeInTheDocument()
  })

  it('collapses the admin navigation behind a Menu button on phones', async () => {
    mockSignedIn({ 'GET /api/v1/admin/stats': () => json({ data: stats }) })
    const user = userEvent.setup()
    const { router } = renderRoute('/admin')

    const toggle = await screen.findByRole('button', { name: 'Menu' })
    const nav = screen.getByRole('navigation', { name: 'Admin navigation' })
    expect(toggle).toHaveAttribute('aria-expanded', 'false')
    expect(nav).toHaveClass('hidden')

    await user.click(toggle)
    expect(nav).not.toHaveClass('hidden')
    await user.click(within(nav).getByRole('link', { name: 'Gallery' }))
    // Admin routes are lazy-loaded, so navigation completes once the page chunk loads.
    await waitFor(() => expect(router.state.location.pathname).toBe('/admin/gallery'))
    expect(screen.getByRole('navigation', { name: 'Admin navigation' })).toHaveClass('hidden')
  })

  it('returns to the login page when the session expires mid-use', async () => {
    mockSignedIn({ 'GET /api/v1/admin/stats': () => apiError(401, 'UNAUTHENTICATED') })
    const { router } = renderRoute('/admin')

    expect(await screen.findByRole('heading', { name: 'Admin sign in' })).toBeInTheDocument()
    expect(router.state.location.pathname).toBe('/admin/login')
  })
})
