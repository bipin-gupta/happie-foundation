import { describe, expect, it } from 'vitest'
import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { renderRoute } from '../../test/renderRoute'
import { apiError, json, mockApi } from '../../test/mockApi'
import { page, summary } from '../../test/publicFixtures'

function eventsHandler(byKey: Record<string, Response | (() => Response)>) {
  return (_init: RequestInit | undefined, url: string) => {
    const params = new URL(url, 'http://x').searchParams
    const entry = byKey[`${params.get('status')}:${params.get('page')}`]
    return typeof entry === 'function' ? entry() : (entry?.clone() ?? json({ data: page([]) }))
  }
}

describe('public events page', () => {
  it('shows a loading skeleton, then upcoming events by default', async () => {
    mockApi({ 'GET /api/v1/events': eventsHandler({ 'upcoming:1': json({ data: page([summary(1, { location: 'Community hall' })]) }) }) })
    renderRoute('/events')

    expect(screen.getByRole('status', { name: 'Loading…' })).toBeInTheDocument()
    expect(await screen.findByRole('heading', { name: 'Event 1' })).toBeInTheDocument()
    expect(screen.getByText('Community hall')).toBeInTheDocument()
    expect(screen.getByRole('tab', { name: 'Upcoming' })).toHaveAttribute('aria-selected', 'true')
    // Shown in India time regardless of the viewer's timezone.
    expect(screen.getByText(/10:00\s?am IST/i)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /Event 1/ })).toHaveAttribute('href', '/events/event-1')
  })

  it('switches to past events', async () => {
    mockApi({
      'GET /api/v1/events': eventsHandler({
        'upcoming:1': json({ data: page([summary(1)]) }),
        'past:1': json({ data: page([summary(9, { title: 'Old Event' })]) }),
      }),
    })
    const user = userEvent.setup()
    renderRoute('/events')

    await screen.findByRole('heading', { name: 'Event 1' })
    await user.click(screen.getByRole('tab', { name: 'Past' }))
    expect(await screen.findByRole('heading', { name: 'Old Event' })).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Event 1' })).not.toBeInTheDocument()
  })

  it('loads more events into the same list', async () => {
    const fetchMock = mockApi({
      'GET /api/v1/events': eventsHandler({
        'upcoming:1': json({ data: page([summary(1)], 1, 2) }),
        'upcoming:2': json({ data: page([summary(2)], 2, 2) }),
      }),
    })
    const user = userEvent.setup()
    renderRoute('/events')

    await user.click(await screen.findByRole('button', { name: 'Load more' }))
    expect(await screen.findByRole('heading', { name: 'Event 2' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Event 1' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Load more' })).not.toBeInTheDocument()
    expect(fetchMock.mock.calls.map(([u]) => String(u))).toContain('/api/v1/events?status=upcoming&page=2&limit=9&lang=en')
  })

  it('shows empty states per tab', async () => {
    mockApi({ 'GET /api/v1/events': eventsHandler({}) })
    const user = userEvent.setup()
    renderRoute('/events')

    expect(await screen.findByText('No upcoming events right now. Please check back soon.')).toBeInTheDocument()
    await user.click(screen.getByRole('tab', { name: 'Past' }))
    expect(await screen.findByText('No past events yet.')).toBeInTheDocument()
  })

  it('shows an error state that can retry', async () => {
    let fail = true
    mockApi({
      'GET /api/v1/events': () => (fail ? apiError(500, 'INTERNAL_ERROR') : json({ data: page([summary(1)]) })),
    })
    const user = userEvent.setup()
    renderRoute('/events')

    expect(await screen.findByRole('alert')).toHaveTextContent("We couldn't load this right now.")
    fail = false
    await user.click(screen.getByRole('button', { name: 'Try again' }))
    expect(await screen.findByRole('heading', { name: 'Event 1' })).toBeInTheDocument()
  })
})
