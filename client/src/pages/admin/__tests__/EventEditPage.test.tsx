import { describe, expect, it } from 'vitest'
import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { renderRoute } from '../../../test/renderRoute'
import { callsTo, json, jsonBody, mockSignedIn } from '../../../test/mockApi'
import { makeEvent, makeFile } from '../../../test/adminFixtures'

const EVENTS_URL = '/api/v1/admin/events'

describe('new event form', () => {
  it('validates required fields and date order without calling the API', async () => {
    const fetchMock = mockSignedIn()
    const user = userEvent.setup()
    renderRoute('/admin/events/new')

    await user.click(await screen.findByRole('button', { name: 'Create event' }))
    expect(await screen.findAllByText('English text is required.')).toHaveLength(2) // title + description
    expect(screen.getByText('Choose a start date and time.')).toBeInTheDocument()

    await user.type(screen.getByLabelText('Starts'), '2026-12-10T10:00')
    await user.type(screen.getByLabelText('Ends (optional)'), '2026-12-09T10:00')
    await user.click(screen.getByRole('button', { name: 'Create event' }))
    expect(await screen.findByText('The end must be after the start.')).toBeInTheDocument()

    expect(callsTo(fetchMock, 'POST', EVENTS_URL)).toHaveLength(0)
  })

  it('keeps Hindi and Marathi under a collapsed "Other languages" section', async () => {
    mockSignedIn()
    renderRoute('/admin/events/new')
    const titleHi = await screen.findByLabelText('Hindi (हिन्दी)', { selector: '#title-hi' })
    expect(titleHi.closest('details')).not.toHaveAttribute('open')
    expect(screen.getAllByText('Other languages (optional)').length).toBeGreaterThan(0)
  })

  it('creates the event with ISO dates and opens it for image upload', async () => {
    const created = makeEvent({ id: 'new1' })
    const fetchMock = mockSignedIn({
      [`POST ${EVENTS_URL}`]: () => json({ data: created }, 201),
      [`GET ${EVENTS_URL}/new1`]: () => json({ data: created }),
    })
    const user = userEvent.setup()
    const { router } = renderRoute('/admin/events/new')

    await user.type(await screen.findByLabelText('Title', { selector: '#title-en' }), 'Tree Planting')
    await user.type(screen.getByLabelText('Description', { selector: '#description-en' }), 'Join us.')
    await user.type(screen.getByLabelText('Starts'), '2026-12-10T10:00')
    await user.click(screen.getByRole('button', { name: 'Create event' }))

    expect(await screen.findByText('Event created. You can now add images.')).toBeInTheDocument()
    await waitFor(() => expect(router.state.location.pathname).toBe('/admin/events/new1'))

    const body = jsonBody(fetchMock, 'POST', EVENTS_URL) as Record<string, unknown>
    expect(body).toMatchObject({
      title: { en: 'Tree Planting', hi: '', mr: '' },
      description: { en: 'Join us.' },
      endsAt: null,
      location: null,
    })
    expect(body.startsAt).toBe(new Date('2026-12-10T10:00').toISOString())
  })

  it('shows server validation errors on the matching field', async () => {
    mockSignedIn({
      [`POST ${EVENTS_URL}`]: () =>
        json(
          { error: { code: 'VALIDATION_ERROR', message: 'x', details: [{ location: 'body', path: 'title.en', message: 'Server says no' }] } },
          400,
        ),
    })
    const user = userEvent.setup()
    renderRoute('/admin/events/new')
    await user.type(await screen.findByLabelText('Title', { selector: '#title-en' }), 'X')
    await user.type(screen.getByLabelText('Description', { selector: '#description-en' }), 'Y')
    await user.type(screen.getByLabelText('Starts'), '2026-12-10T10:00')
    await user.click(screen.getByRole('button', { name: 'Create event' }))
    expect(await screen.findByText('Server says no')).toBeInTheDocument()
  })
})

describe('edit event', () => {
  it('loads the event, saves changes with PATCH', async () => {
    const fetchMock = mockSignedIn({
      [`GET ${EVENTS_URL}/e1`]: () => json({ data: makeEvent() }),
      [`PATCH ${EVENTS_URL}/e1`]: () => json({ data: makeEvent({ title: { en: 'Renamed', hi: '', mr: '' } }) }),
    })
    const user = userEvent.setup()
    renderRoute('/admin/events/e1')

    const title = await screen.findByLabelText('Title', { selector: '#title-en' })
    expect(title).toHaveValue('Tree Planting')
    expect(screen.getByText('Web address: /events/tree-planting')).toBeInTheDocument()

    await user.clear(title)
    await user.type(title, 'Renamed')
    await user.click(screen.getByRole('button', { name: 'Save' }))

    expect(await screen.findByText('Event saved.')).toBeInTheDocument()
    expect(jsonBody(fetchMock, 'PATCH', `${EVENTS_URL}/e1`)).toMatchObject({ title: { en: 'Renamed' } })
  })

  it('disables Publish while there are unsaved changes', async () => {
    mockSignedIn({ [`GET ${EVENTS_URL}/e1`]: () => json({ data: makeEvent() }) })
    const user = userEvent.setup()
    renderRoute('/admin/events/e1')

    const publish = await screen.findByRole('button', { name: 'Publish' })
    expect(publish).toBeEnabled()
    await user.type(screen.getByLabelText('Title', { selector: '#title-en' }), '!')
    expect(publish).toBeDisabled()
  })

  it('uploads a cover image as multipart and shows it', async () => {
    const withCover = makeEvent({ coverImage: { url: 'https://res.cloudinary.test/c.jpg', publicId: 'happie/events/c' } })
    const fetchMock = mockSignedIn({
      [`GET ${EVENTS_URL}/e1`]: () => json({ data: makeEvent() }),
      [`PUT ${EVENTS_URL}/e1/cover`]: () => json({ data: withCover }),
    })
    const user = userEvent.setup()
    renderRoute('/admin/events/e1')

    await user.upload(await screen.findByLabelText('Cover image'), makeFile('cover.png'))

    expect(await screen.findByText('Cover image saved.')).toBeInTheDocument()
    const [call] = callsTo(fetchMock, 'PUT', `${EVENTS_URL}/e1/cover`)
    const body = call![1]!.body as FormData
    expect(body).toBeInstanceOf(FormData)
    expect((body.get('image') as File).name).toBe('cover.png')
    expect(await screen.findByRole('img', { name: 'Cover image preview' })).toHaveAttribute('src', withCover.coverImage!.url)
  })

  it('rejects an oversized image before uploading', async () => {
    const fetchMock = mockSignedIn({ [`GET ${EVENTS_URL}/e1`]: () => json({ data: makeEvent() }) })
    const user = userEvent.setup()
    renderRoute('/admin/events/e1')

    await user.upload(await screen.findByLabelText('Cover image'), makeFile('huge.png', 'image/png', 6 * 1024 * 1024))
    expect(await screen.findByText('This image is larger than 5 MB.')).toBeInTheDocument()
    expect(callsTo(fetchMock, 'PUT', `${EVENTS_URL}/e1/cover`)).toHaveLength(0)
  })

  it('adds gallery photos one request per file and disables adding at 10', async () => {
    const nine = Array.from({ length: 9 }, (_, i) => ({ url: `https://x/${i}.jpg`, publicId: `happie/events/${i}` }))
    const ten = [...nine, { url: 'https://x/9.jpg', publicId: 'happie/events/9' }]
    const fetchMock = mockSignedIn({
      [`GET ${EVENTS_URL}/e1`]: () => json({ data: makeEvent({ gallery: nine }) }),
      [`POST ${EVENTS_URL}/e1/gallery`]: () => json({ data: makeEvent({ gallery: ten }) }, 201),
    })
    const user = userEvent.setup()
    renderRoute('/admin/events/e1')

    expect(await screen.findByText('Photos (9/10)')).toBeInTheDocument()
    await user.upload(screen.getByLabelText('Add photos'), [makeFile('a.png'), makeFile('b.png')])

    // Only one slot was left, so only one request is sent.
    expect(await screen.findByText('Photos (10/10)')).toBeInTheDocument()
    expect(callsTo(fetchMock, 'POST', `${EVENTS_URL}/e1/gallery`)).toHaveLength(1)
    expect(screen.getByRole('button', { name: 'Add photos' })).toBeDisabled()
  })
})
