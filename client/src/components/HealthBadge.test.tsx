import { describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import { HealthBadge } from './HealthBadge'

describe('HealthBadge', () => {
  it('shows ok and the DB status when the API is healthy', async () => {
    render(<HealthBadge />)
    expect(await screen.findByText('API: ok · DB: connected')).toBeInTheDocument()
    expect(fetch).toHaveBeenCalledWith('/api/v1/health', expect.objectContaining({ credentials: 'include' }))
  })

  it('shows the DB as disconnected when the server reports it', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => Response.json({ data: { status: 'ok', db: 'disconnected', uptime: 1 } })),
    )
    render(<HealthBadge />)
    expect(await screen.findByText('API: ok · DB: disconnected')).toBeInTheDocument()
  })

  it('shows unreachable when the request fails', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => Promise.reject(new TypeError('Failed to fetch'))))
    render(<HealthBadge />)
    expect(await screen.findByText('API: unreachable')).toBeInTheDocument()
  })

  it('shows unreachable when the proxy returns an error', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response('', { status: 502 })))
    render(<HealthBadge />)
    expect(await screen.findByText('API: unreachable')).toBeInTheDocument()
  })
})
