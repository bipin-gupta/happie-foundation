import type { ApiErrorBody, ApiSuccess } from '../types/api'

/** Relative on purpose: Vite proxies it in dev and Vercel rewrites it in production. */
export const API_BASE = '/api/v1'

/** Per-field problem reported by the server's validate() middleware. */
export interface ApiFieldIssue {
  location?: string
  path: string
  message: string
}

export class ApiError extends Error {
  readonly status: number
  readonly code: string
  readonly details: ApiFieldIssue[]

  constructor(status: number, code: string, message: string, details: ApiFieldIssue[] = []) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.code = code
    this.details = details
  }
}

export interface ApiRequestOptions extends Omit<RequestInit, 'body'> {
  /** Serialised as JSON with the right Content-Type. */
  json?: unknown
  /** Multipart upload. The browser sets the Content-Type (with boundary) itself. */
  formData?: FormData
}

export async function apiFetch<T>(path: string, options: ApiRequestOptions = {}): Promise<T> {
  const { json, formData, headers, ...init } = options
  const finalHeaders = new Headers(headers)
  finalHeaders.set('Accept', 'application/json')
  if (json !== undefined) finalHeaders.set('Content-Type', 'application/json')

  let response: Response
  try {
    response = await fetch(`${API_BASE}${path}`, {
      ...init,
      headers: finalHeaders,
      body: formData ?? (json !== undefined ? JSON.stringify(json) : undefined),
      credentials: 'include', // send the admin session cookie
    })
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') throw error
    throw new ApiError(0, 'NETWORK_ERROR', 'Network request failed')
  }

  // 204 No Content (e.g. logout): nothing to unwrap.
  if (response.status === 204) return undefined as T

  const body = await readJson(response)

  if (!response.ok) {
    if (isErrorBody(body)) {
      const details = Array.isArray(body.error.details) ? (body.error.details as ApiFieldIssue[]) : []
      throw new ApiError(response.status, body.error.code, body.error.message, details)
    }
    throw new ApiError(response.status, 'HTTP_ERROR', `Request failed with status ${response.status}`)
  }

  if (!isSuccessBody<T>(body)) {
    throw new ApiError(response.status, 'INVALID_RESPONSE', 'Unexpected response from server')
  }
  return body.data
}

export const api = {
  get: <T>(path: string, options?: ApiRequestOptions) =>
    apiFetch<T>(path, { ...options, method: 'GET' }),
  post: <T>(path: string, json?: unknown, options?: ApiRequestOptions) =>
    apiFetch<T>(path, { ...options, method: 'POST', json }),
  put: <T>(path: string, json?: unknown, options?: ApiRequestOptions) =>
    apiFetch<T>(path, { ...options, method: 'PUT', json }),
  patch: <T>(path: string, json?: unknown, options?: ApiRequestOptions) =>
    apiFetch<T>(path, { ...options, method: 'PATCH', json }),
  delete: <T = void>(path: string, options?: ApiRequestOptions) =>
    apiFetch<T>(path, { ...options, method: 'DELETE' }),
  /** Uploads one file in the "image" field, plus optional JSON metadata in "data". */
  upload: <T>(path: string, file: File, options: { method?: 'POST' | 'PUT'; data?: unknown } = {}) => {
    const formData = new FormData()
    formData.append('image', file)
    if (options.data !== undefined) formData.append('data', JSON.stringify(options.data))
    return apiFetch<T>(path, { method: options.method ?? 'POST', formData })
  },
}

async function readJson(response: Response): Promise<unknown> {
  // Proxy errors and 204s can have non-JSON or empty bodies.
  const text = await response.text()
  if (!text) return null
  try {
    return JSON.parse(text)
  } catch {
    return null
  }
}

function isErrorBody(body: unknown): body is ApiErrorBody {
  return typeof body === 'object' && body !== null && 'error' in body
}

function isSuccessBody<T>(body: unknown): body is ApiSuccess<T> {
  return typeof body === 'object' && body !== null && 'data' in body
}
