import { describe, expect, it } from 'vitest'
import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { renderRoute } from '../../test/renderRoute'
import { ADMIN, apiError, callsTo, json, mockApi } from '../../test/mockApi'

async function openLogin() {
  const user = userEvent.setup()
  const result = renderRoute('/admin/login')
  await screen.findByRole('heading', { name: 'Admin sign in' })
  return {
    user,
    ...result,
    email: screen.getByLabelText('Email'),
    password: screen.getByLabelText('Password'),
    submit: screen.getByRole('button', { name: 'Sign in' }),
  }
}

describe('login form validation', () => {
  it('requires email and password, without calling the API', async () => {
    const fetchMock = mockApi()
    const { user, submit, email } = await openLogin()

    await user.click(submit)

    expect(await screen.findByText('Enter your email address.')).toBeInTheDocument()
    expect(screen.getByText('Enter your password.')).toBeInTheDocument()
    expect(email).toHaveAttribute('aria-invalid', 'true')
    expect(callsTo(fetchMock, 'POST', '/api/v1/auth/login')).toHaveLength(0)
  })

  it('rejects an invalid email address', async () => {
    const fetchMock = mockApi()
    const { user, email, password, submit } = await openLogin()

    await user.type(email, 'not-an-email')
    await user.type(password, 'whatever')
    await user.click(submit)

    expect(await screen.findByText('Enter a valid email address.')).toBeInTheDocument()
    expect(callsTo(fetchMock, 'POST', '/api/v1/auth/login')).toHaveLength(0)
  })
})

describe('login submission', () => {
  it('signs in and goes to the dashboard', async () => {
    const fetchMock = mockApi({ 'POST /api/v1/auth/login': () => json({ data: ADMIN }) })
    const { user, email, password, submit, router } = await openLogin()

    await user.type(email, '  owner@example.org ')
    await user.type(password, 'correct horse battery staple')
    await user.click(submit)

    expect(await screen.findByRole('heading', { level: 1, name: 'Dashboard' })).toBeInTheDocument()
    expect(router.state.location.pathname).toBe('/admin')
    expect(screen.getByText('Signed in as owner@example.org')).toBeInTheDocument()

    const calls = callsTo(fetchMock, 'POST', '/api/v1/auth/login')
    expect(calls).toHaveLength(1)
    expect(JSON.parse(calls[0]![1]!.body as string)).toEqual({
      email: 'owner@example.org',
      password: 'correct horse battery staple',
    })
  })

  it('shows one generic message for wrong credentials, without hinting which was wrong', async () => {
    mockApi({
      'POST /api/v1/auth/login': () => apiError(401, 'INVALID_CREDENTIALS', 'Email or password is incorrect'),
    })
    const { user, email, password, submit } = await openLogin()

    await user.type(email, 'nobody@example.org')
    await user.type(password, 'wrong')
    await user.click(submit)

    const alert = await screen.findByRole('alert')
    expect(alert).toHaveTextContent('Email or password is incorrect.')
    expect(alert.textContent).not.toMatch(/not found|no account|does not exist|unknown/i)
  })

  it('explains rate limiting', async () => {
    mockApi({ 'POST /api/v1/auth/login': () => apiError(429, 'RATE_LIMITED') })
    const { user, email, password, submit } = await openLogin()

    await user.type(email, 'owner@example.org')
    await user.type(password, 'x')
    await user.click(submit)

    expect(await screen.findByRole('alert')).toHaveTextContent('Please wait 15 minutes')
  })

  it('explains when the server is unreachable', async () => {
    mockApi({ 'POST /api/v1/auth/login': () => Promise.reject(new TypeError('Failed to fetch')) })
    const { user, email, password, submit } = await openLogin()

    await user.type(email, 'owner@example.org')
    await user.type(password, 'x')
    await user.click(submit)

    expect(await screen.findByRole('alert')).toHaveTextContent("can't reach the server")
  })
})
