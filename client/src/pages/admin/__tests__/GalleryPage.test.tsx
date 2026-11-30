import { describe, expect, it } from 'vitest'
import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { renderRoute } from '../../../test/renderRoute'
import { callsTo, json, jsonBody, mockSignedIn } from '../../../test/mockApi'
import { makeFile, makeGalleryItem, paginated } from '../../../test/adminFixtures'

const URL_ = '/api/v1/admin/gallery'
const items = [makeGalleryItem('g1', 'First'), makeGalleryItem('g2', 'Second'), makeGalleryItem('g3', 'Third')]

const base = {
  [`GET ${URL_}`]: () => json({ data: items }),
  'GET /api/v1/admin/events': () => json({ data: paginated([]) }),
}

describe('admin gallery', () => {
  it('uploads several photos, one request each', async () => {
    const fetchMock = mockSignedIn({ ...base, [`POST ${URL_}`]: () => json({ data: items[0] }, 201) })
    const user = userEvent.setup()
    renderRoute('/admin/gallery')

    await screen.findByText('First')
    await user.upload(screen.getByLabelText('Upload photos'), [makeFile('a.png'), makeFile('b.jpg', 'image/jpeg')])

    expect(await screen.findByText('2 images uploaded.')).toBeInTheDocument()
    expect(callsTo(fetchMock, 'POST', URL_)).toHaveLength(2)
  })

  it('reorders with the complete list of ids', async () => {
    const fetchMock = mockSignedIn({
      ...base,
      [`PUT ${URL_}/order`]: (init) => {
        const { ids } = JSON.parse(init!.body as string) as { ids: string[] }
        return json({ data: ids.map((id) => items.find((i) => i.id === id)) })
      },
    })
    const user = userEvent.setup()
    renderRoute('/admin/gallery')

    await user.click(await screen.findByRole('button', { name: 'Move Third up' }))

    await waitFor(() => expect(jsonBody(fetchMock, 'PUT', `${URL_}/order`)).toEqual({ ids: ['g1', 'g3', 'g2'] }))
    const titles = screen.getAllByRole('listitem').map((li) => within(li).queryByText(/First|Second|Third/)?.textContent)
    expect(titles).toEqual(['First', 'Third', 'Second'])
  })

  it('edits a photo title and status', async () => {
    const fetchMock = mockSignedIn({
      ...base,
      [`PATCH ${URL_}/g1`]: () => json({ data: makeGalleryItem('g1', 'Renamed', { status: 'draft' }) }),
    })
    const user = userEvent.setup()
    renderRoute('/admin/gallery')

    const first = (await screen.findByText('First')).closest('li')!
    await user.click(within(first).getByRole('button', { name: 'Edit' }))
    const title = within(first).getByLabelText('Title', { selector: '[id$="title-en"]' })
    await user.clear(title)
    await user.type(title, 'Renamed')
    await user.selectOptions(within(first).getByLabelText('Status'), 'draft')
    await user.click(within(first).getByRole('button', { name: 'Save' }))

    expect(await screen.findByText('Photo updated.')).toBeInTheDocument()
    expect(jsonBody(fetchMock, 'PATCH', `${URL_}/g1`)).toMatchObject({ title: { en: 'Renamed' }, status: 'draft', eventId: null })
  })

  it('deletes after confirmation', async () => {
    const fetchMock = mockSignedIn({ ...base, [`DELETE ${URL_}/g2`]: () => new Response(null, { status: 204 }) })
    const user = userEvent.setup()
    renderRoute('/admin/gallery')

    const second = (await screen.findByText('Second')).closest('li')!
    await user.click(within(second).getByRole('button', { name: 'Delete' }))
    await user.click(within(await screen.findByRole('dialog', { name: 'Delete this photo?' })).getByRole('button', { name: 'Delete' }))

    expect(await screen.findByText('Photo deleted.')).toBeInTheDocument()
    expect(callsTo(fetchMock, 'DELETE', `${URL_}/g2`)).toHaveLength(1)
  })
})
