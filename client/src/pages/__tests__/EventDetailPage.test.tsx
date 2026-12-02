import { describe, expect, it } from 'vitest'
import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { renderRoute } from '../../test/renderRoute'
import { apiError, json, mockApi } from '../../test/mockApi'
import { fullEvent } from '../../test/publicFixtures'

const URL_ = '/api/v1/events/event-1'

describe('public event detail', () => {
  it('shows the event with IST dates, location, paragraphs and photos', async () => {
    mockApi({
      [`GET ${URL_}`]: () =>
        json({
          data: fullEvent({
            title: 'Tree Planting',
            description: 'First paragraph.\n\nSecond paragraph.',
            endsAt: '2026-12-10T07:30:00.000Z',
            location: 'Community park',
            coverImage: { url: 'https://res.cloudinary.com/demo/image/upload/v1/cover.jpg' },
            gallery: [
              { url: 'https://res.cloudinary.com/demo/image/upload/v1/p1.jpg' },
              { url: 'https://res.cloudinary.com/demo/image/upload/v1/p2.jpg' },
            ],
          }),
        }),
    })
    renderRoute('/events/event-1')

    expect(await screen.findByRole('heading', { level: 1, name: 'Tree Planting' })).toBeInTheDocument()
    expect(screen.getByText('Community park')).toBeInTheDocument()
    // Start and end are separate <time> elements; check the combined text, in IST.
    const when = screen.getByText((_, el) => el?.tagName === 'DD' && /10:00\s?am.*1:00\s?pm.*IST/i.test(el.textContent ?? ''))
    expect(when.querySelectorAll('time')).toHaveLength(2)
    expect(screen.getByText('First paragraph.')).toBeInTheDocument()
    expect(screen.getByText('Second paragraph.')).toBeInTheDocument()
    expect(screen.getAllByRole('button', { name: /Open photo/ })).toHaveLength(2)
    expect(document.title).toBe('Tree Planting | Happie Foundation')
  })

  it('requests a right-sized cover image from Cloudinary', async () => {
    mockApi({
      [`GET ${URL_}`]: () => json({ data: fullEvent({ coverImage: { url: 'https://res.cloudinary.com/demo/image/upload/v1/cover.jpg' } }) }),
    })
    renderRoute('/events/event-1')
    await screen.findByRole('heading', { level: 1 })
    const img = document.querySelector('article img') as HTMLImageElement
    expect(img.src).toContain('/image/upload/w_1200,c_limit,q_auto,f_auto/v1/cover.jpg')
  })

  it('opens photos in a lightbox, moves between them and closes', async () => {
    mockApi({
      [`GET ${URL_}`]: () =>
        json({ data: fullEvent({ title: 'Drive', gallery: [{ url: 'https://x/1.jpg' }, { url: 'https://x/2.jpg' }] }) }),
    })
    const user = userEvent.setup()
    renderRoute('/events/event-1')

    await user.click(await screen.findByRole('button', { name: 'Open photo: Drive, photo 1' }))
    const dialog = await screen.findByRole('dialog', { name: 'Drive, photo 1' })
    expect(within(dialog).getByText(/1 of 2/)).toBeInTheDocument()

    await user.click(within(dialog).getByRole('button', { name: 'Next' }))
    expect(await screen.findByRole('dialog', { name: 'Drive, photo 2' })).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Close' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
  })

  it('shows "not available" for unknown or unpublished events', async () => {
    mockApi({ [`GET ${URL_}`]: () => apiError(404, 'NOT_FOUND') })
    renderRoute('/events/event-1')
    expect(await screen.findByRole('heading', { name: 'Event not available' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Back to events' })).toHaveAttribute('href', '/events')
  })

  it('shows a retryable error when the server fails', async () => {
    mockApi({ [`GET ${URL_}`]: () => apiError(500, 'INTERNAL_ERROR') })
    renderRoute('/events/event-1')
    expect(await screen.findByRole('button', { name: 'Try again' })).toBeInTheDocument()
  })
})
