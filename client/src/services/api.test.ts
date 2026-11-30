import { describe, expect, it, vi } from 'vitest'
import { ApiError, api } from './api'

function mockFetch(response: Response) {
  const fn = vi.fn(async () => response)
  vi.stubGlobal('fetch', fn)
  return fn
}

describe('api', () => {
  it('prefixes /api/v1, sends credentials and unwraps { data }', async () => {
    const fetchMock = mockFetch(Response.json({ data: { hello: 'world' } }))

    await expect(api.get('/things')).resolves.toEqual({ hello: 'world' })

    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit]
    expect(url).toBe('/api/v1/things')
    expect(init.credentials).toBe('include')
    expect(init.method).toBe('GET')
  })

  it('serialises JSON bodies on POST', async () => {
    const fetchMock = mockFetch(Response.json({ data: { id: 1 } }, { status: 201 }))

    await api.post('/things', { name: 'x' })

    const [, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit]
    expect(init.body).toBe('{"name":"x"}')
    expect(new Headers(init.headers).get('Content-Type')).toBe('application/json')
  })

  it('returns undefined for 204 No Content', async () => {
    mockFetch(new Response(null, { status: 204 }))
    await expect(api.post('/auth/logout')).resolves.toBeUndefined()
  })

  it('throws ApiError with the server error code and message', async () => {
    mockFetch(Response.json({ error: { code: 'VALIDATION_ERROR', message: 'Bad input' } }, { status: 400 }))

    const error = await api.get('/things').catch((e: unknown) => e)
    expect(error).toBeInstanceOf(ApiError)
    expect(error).toMatchObject({ status: 400, code: 'VALIDATION_ERROR', message: 'Bad input' })
  })

  it('throws HTTP_ERROR for non-JSON error responses', async () => {
    mockFetch(new Response('Bad Gateway', { status: 502 }))
    await expect(api.get('/x')).rejects.toMatchObject({ status: 502, code: 'HTTP_ERROR' })
  })

  it('throws NETWORK_ERROR when fetch rejects', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => Promise.reject(new TypeError('Failed to fetch'))))
    await expect(api.get('/x')).rejects.toMatchObject({ status: 0, code: 'NETWORK_ERROR' })
  })
})
