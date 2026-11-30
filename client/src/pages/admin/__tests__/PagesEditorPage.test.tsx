import { describe, expect, it } from 'vitest'
import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { renderRoute } from '../../../test/renderRoute'
import { callsTo, json, jsonBody, mockSignedIn } from '../../../test/mockApi'
import { tr } from '../../../test/adminFixtures'

const about = {
  key: 'about',
  status: 'draft',
  updatedAt: null,
  sections: [{ key: 'mission', heading: tr('Our mission'), body: tr('Text') }],
}

describe('pages editor', () => {
  it('redirects /admin/pages to the home page tab', async () => {
    mockSignedIn({ 'GET /api/v1/admin/pages/home': () => json({ data: { ...about, key: 'home', sections: [] } }) })
    const { router } = renderRoute('/admin/pages')
    expect(await screen.findByText('This page has no sections yet.')).toBeInTheDocument()
    expect(router.state.location.pathname).toBe('/admin/pages/home')
  })

  it('adds a section and saves the page', async () => {
    const fetchMock = mockSignedIn({
      'GET /api/v1/admin/pages/about': () => json({ data: about }),
      'PUT /api/v1/admin/pages/about': (init) => json({ data: { ...about, ...JSON.parse(init!.body as string) } }),
    })
    const user = userEvent.setup()
    renderRoute('/admin/pages/about')

    expect(await screen.findByDisplayValue('Our mission')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Add section' }))
    await user.type(screen.getByLabelText('Heading', { selector: '#sections-1-heading-en' }), 'Our story')
    await user.type(screen.getByLabelText('Text', { selector: '#sections-1-body-en' }), 'Para one.')
    await user.selectOptions(screen.getByLabelText('Status'), 'published')
    await user.click(screen.getByRole('button', { name: 'Save page' }))

    expect(await screen.findByText('Page saved.')).toBeInTheDocument()
    expect(jsonBody(fetchMock, 'PUT', '/api/v1/admin/pages/about')).toMatchObject({
      status: 'published',
      sections: [
        { key: 'mission', heading: { en: 'Our mission' } },
        { key: 'section-2', heading: { en: 'Our story' }, body: { en: 'Para one.' } },
      ],
    })
  })

  it('rejects duplicate section ids', async () => {
    const fetchMock = mockSignedIn({ 'GET /api/v1/admin/pages/about': () => json({ data: about }) })
    const user = userEvent.setup()
    renderRoute('/admin/pages/about')

    await screen.findByDisplayValue('Our mission')
    await user.click(screen.getByRole('button', { name: 'Add section' }))
    const key = screen.getByLabelText('Section id', { selector: '#section-1-key' })
    await user.clear(key)
    await user.type(key, 'mission')
    await user.type(screen.getByLabelText('Heading', { selector: '#sections-1-heading-en' }), 'H')
    await user.type(screen.getByLabelText('Text', { selector: '#sections-1-body-en' }), 'B')
    await user.click(screen.getByRole('button', { name: 'Save page' }))

    expect(await screen.findByText('Each section needs a different id.')).toBeInTheDocument()
    expect(callsTo(fetchMock, 'PUT', '/api/v1/admin/pages/about')).toHaveLength(0)
  })
})
