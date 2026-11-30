import { describe, expect, it } from 'vitest'
import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { renderRoute } from '../test/renderRoute'
import { ADMIN, callsTo, json, mockApi, mockSignedIn } from '../test/mockApi'

describe('ProtectedRoute', () => {
  it('redirects to /admin/login when signed out', async () => {
    const { router } = renderRoute('/admin')

    expect(await screen.findByRole('heading', { name: 'Admin sign in' })).toBeInTheDocument()
    expect(router.state.location.pathname).toBe('/admin/login')
    expect(router.state.location.state).toEqual({ from: '/admin' })
    expect(screen.queryByRole('heading', { name: 'Dashboard' })).not.toBeInTheDocument()
  })

  it('shows a loading state while the session is being checked', async () => {
    let resolveMe: (r: Response) => void = () => {}
    mockApi({ 'GET /api/v1/auth/me': () => new Promise<Response>((resolve) => (resolveMe = resolve)) })
    renderRoute('/admin')

    expect(await screen.findByRole('status', { name: 'Checking your session…' })).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Dashboard' })).not.toBeInTheDocument()

    resolveMe(json({ data: ADMIN }))
    expect(await screen.findByRole('heading', { name: 'Dashboard' })).toBeInTheDocument()
  })

  it('renders the admin page when signed in, and stays signed in on reload', async () => {
    mockSignedIn()
    const first = renderRoute('/admin')
    expect(await screen.findByRole('heading', { name: 'Dashboard' })).toBeInTheDocument()
    first.unmount()

    // A "refresh" is a fresh mount; the cookie-backed session is re-read from /auth/me.
    renderRoute('/admin')
    expect(await screen.findByRole('heading', { name: 'Dashboard' })).toBeInTheDocument()
  })

  it('redirects a signed-in admin away from the login page', async () => {
    mockSignedIn()
    const { router } = renderRoute('/admin/login')
    expect(await screen.findByRole('heading', { name: 'Dashboard' })).toBeInTheDocument()
    expect(router.state.location.pathname).toBe('/admin')
  })

  it('logs out and returns to the login page', async () => {
    const user = userEvent.setup()
    const fetchMock = mockSignedIn()
    const { router } = renderRoute('/admin')

    await user.click(await screen.findByRole('button', { name: 'Log out' }))

    expect(await screen.findByRole('heading', { name: 'Admin sign in' })).toBeInTheDocument()
    expect(router.state.location.pathname).toBe('/admin/login')
    expect(callsTo(fetchMock, 'POST', '/api/v1/auth/logout')).toHaveLength(1)
  })
})
