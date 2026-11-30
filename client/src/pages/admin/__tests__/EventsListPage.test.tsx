import { describe, expect, it } from 'vitest'
import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { renderRoute } from '../../../test/renderRoute'
import { callsTo, json, mockSignedIn } from '../../../test/mockApi'
import { makeEvent, paginated } from '../../../test/adminFixtures'

const EVENTS_URL = '/api/v1/admin/events'

describe('admin events list', () => {
  it('lists events with their status', async () => {
    mockSignedIn({
      [`GET ${EVENTS_URL}`]: () =>
        json({ data: paginated([makeEvent(), makeEvent({ id: 'e2', title: { en: 'Food Drive', hi: '', mr: '' }, status: 'published' })]) }),
    })
    renderRoute('/admin/events')

    expect(await screen.findByRole('link', { name: 'Tree Planting' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Food Drive' })).toBeInTheDocument()
    expect(screen.getAllByText('Draft').length).toBeGreaterThan(0)
  })

  it('shows an empty state', async () => {
    mockSignedIn({ [`GET ${EVENTS_URL}`]: () => json({ data: paginated([]) }) })
    renderRoute('/admin/events')
    expect(await screen.findByText('No events yet.')).toBeInTheDocument()
  })

  it('shows an error state with retry', async () => {
    let fail = true
    mockSignedIn({
      [`GET ${EVENTS_URL}`]: () => (fail ? json({ error: { code: 'X', message: 'x' } }, 500) : json({ data: paginated([makeEvent()]) })),
    })
    const user = userEvent.setup()
    renderRoute('/admin/events')

    await user.click(await screen.findByRole('button', { name: 'Try again' }))
    fail = false
    await user.click(await screen.findByRole('button', { name: 'Try again' }))
    expect(await screen.findByRole('link', { name: 'Tree Planting' })).toBeInTheDocument()
  })

  it('asks for confirmation before deleting; cancel does nothing', async () => {
    const fetchMock = mockSignedIn({ [`GET ${EVENTS_URL}`]: () => json({ data: paginated([makeEvent()]) }) })
    const user = userEvent.setup()
    renderRoute('/admin/events')

    await user.click(await screen.findByRole('button', { name: 'Delete' }))
    const dialog = await screen.findByRole('dialog', { name: 'Delete this event?' })
    expect(dialog).toHaveTextContent('"Tree Planting" and all of its images will be permanently deleted')

    await user.click(within(dialog).getByRole('button', { name: 'Cancel' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect(callsTo(fetchMock, 'DELETE', `${EVENTS_URL}/e1`)).toHaveLength(0)
  })

  it('closes the dialog on Escape without deleting', async () => {
    const fetchMock = mockSignedIn({ [`GET ${EVENTS_URL}`]: () => json({ data: paginated([makeEvent()]) }) })
    const user = userEvent.setup()
    renderRoute('/admin/events')

    await user.click(await screen.findByRole('button', { name: 'Delete' }))
    const dialog = await screen.findByRole('dialog')
    dialog.dispatchEvent(new Event('cancel', { cancelable: true }))
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect(callsTo(fetchMock, 'DELETE', `${EVENTS_URL}/e1`)).toHaveLength(0)
  })

  it('deletes after confirmation, shows a toast and refreshes the list', async () => {
    let deleted = false
    const fetchMock = mockSignedIn({
      [`GET ${EVENTS_URL}`]: () => json({ data: paginated(deleted ? [] : [makeEvent()]) }),
      [`DELETE ${EVENTS_URL}/e1`]: () => {
        deleted = true
        return new Response(null, { status: 204 })
      },
      'GET /api/v1/admin/stats': () => json({ data: {} }),
    })
    const user = userEvent.setup()
    renderRoute('/admin/events')

    await user.click(await screen.findByRole('button', { name: 'Delete' }))
    await user.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Delete' }))

    expect(await screen.findByRole('status', { name: '' })).toHaveTextContent('Event deleted.')
    expect(callsTo(fetchMock, 'DELETE', `${EVENTS_URL}/e1`)).toHaveLength(1)
    expect(await screen.findByText('No events yet.')).toBeInTheDocument()
  })

  it('publishes an event and shows a toast', async () => {
    const fetchMock = mockSignedIn({
      [`GET ${EVENTS_URL}`]: () => json({ data: paginated([makeEvent()]) }),
      [`PATCH ${EVENTS_URL}/e1/status`]: () => json({ data: makeEvent({ status: 'published' }) }),
    })
    const user = userEvent.setup()
    renderRoute('/admin/events')

    await user.click(await screen.findByRole('button', { name: 'Publish' }))
    expect(await screen.findByText("Published. It's now visible on the website.")).toBeInTheDocument()
    const [call] = callsTo(fetchMock, 'PATCH', `${EVENTS_URL}/e1/status`)
    expect(JSON.parse(call![1]!.body as string)).toEqual({ status: 'published' })
  })

  it('filters by status', async () => {
    const fetchMock = mockSignedIn({ [`GET ${EVENTS_URL}`]: () => json({ data: paginated([]) }) })
    const user = userEvent.setup()
    renderRoute('/admin/events')

    await user.click(await screen.findByRole('button', { name: 'Drafts' }))
    await waitFor(() =>
      expect(fetchMock.mock.calls.map(([u]) => String(u))).toContain(`${EVENTS_URL}?page=1&limit=20&status=draft`),
    )
  })
})
