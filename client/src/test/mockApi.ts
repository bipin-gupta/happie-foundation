import { vi } from 'vitest'

type Handler = (init: RequestInit | undefined, url: string) => Response | Promise<Response>
/** Keys look like "GET /api/v1/auth/me". */
export type ApiHandlers = Record<string, Handler>

export const ADMIN = {
  id: 'a1',
  email: 'owner@example.org',
  role: 'super_admin' as const,
  lastLogin: null,
}

export const json = (body: unknown, status = 200) => Response.json(body, { status })
export const apiError = (status: number, code: string, message = code) =>
  json({ error: { code, message } }, status)

const DEFAULT_HANDLERS: ApiHandlers = {
  'GET /api/v1/health': () => json({ data: { status: 'ok', db: 'connected', uptime: 1 } }),
  'GET /api/v1/auth/me': () => apiError(401, 'UNAUTHENTICATED'),
  'POST /api/v1/auth/logout': () => new Response(null, { status: 204 }),
}

/** Stubs fetch with per-route handlers (merged over defaults). Returns the mock. */
export function mockApi(handlers: ApiHandlers = {}) {
  const all = { ...DEFAULT_HANDLERS, ...handlers }
  const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input)
    const method = init?.method ?? 'GET'
    // Exact match first, then the same path without its query string.
    const handler = all[`${method} ${url}`] ?? all[`${method} ${url.split('?')[0]}`]
    return handler ? handler(init, url) : apiError(404, 'NOT_FOUND')
  })
  vi.stubGlobal('fetch', fetchMock)
  return fetchMock
}

/** Logged-in session: /auth/me returns the admin. */
export function mockSignedIn(handlers: ApiHandlers = {}) {
  return mockApi({ 'GET /api/v1/auth/me': () => json({ data: ADMIN }), ...handlers })
}

/** Calls made to METHOD url (query string ignored unless included in `url`). */
export function callsTo(fetchMock: ReturnType<typeof mockApi>, method: string, url: string) {
  return fetchMock.mock.calls.filter(([input, init]) => {
    const called = String(input)
    const matches = url.includes('?') ? called === url : called.split('?')[0] === url
    return matches && (init?.method ?? 'GET') === method
  })
}

/** Parsed JSON body of the nth call to METHOD url. */
export function jsonBody(fetchMock: ReturnType<typeof mockApi>, method: string, url: string, n = 0): unknown {
  const call = callsTo(fetchMock, method, url)[n]
  return call ? JSON.parse(call[1]!.body as string) : undefined
}
