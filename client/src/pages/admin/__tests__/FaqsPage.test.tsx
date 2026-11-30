import { describe, expect, it } from 'vitest'
import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { renderRoute } from '../../../test/renderRoute'
import { json, jsonBody, mockSignedIn } from '../../../test/mockApi'
import { makeFaq } from '../../../test/adminFixtures'

const faqs = [makeFaq('f1', 'How can I help?'), makeFaq('f2', 'Where are you?', { status: 'draft' })]

describe('admin FAQs', () => {
  it('adds an FAQ', async () => {
    const fetchMock = mockSignedIn({
      'GET /api/v1/admin/faqs': () => json({ data: faqs }),
      'POST /api/v1/admin/faqs': () => json({ data: makeFaq('f3', 'New?') }, 201),
    })
    const user = userEvent.setup()
    renderRoute('/admin/faqs')

    await user.click(await screen.findByRole('button', { name: 'Add FAQ' }))
    await user.type(screen.getByLabelText('Question', { selector: '#question-en' }), 'Do you accept volunteers?')
    await user.type(screen.getByLabelText('Answer', { selector: '#answer-en' }), 'Yes.')
    await user.click(screen.getByRole('button', { name: 'Save' }))

    expect(await screen.findByText('FAQ added.')).toBeInTheDocument()
    expect(jsonBody(fetchMock, 'POST', '/api/v1/admin/faqs')).toMatchObject({
      question: { en: 'Do you accept volunteers?' },
      answer: { en: 'Yes.' },
      status: 'draft',
    })
  })

  it('reorders and toggles status', async () => {
    const fetchMock = mockSignedIn({
      'GET /api/v1/admin/faqs': () => json({ data: faqs }),
      'PUT /api/v1/admin/faqs/order': () => json({ data: [faqs[1], faqs[0]] }),
      'PATCH /api/v1/admin/faqs/f2': () => json({ data: { ...faqs[1], status: 'published' } }),
    })
    const user = userEvent.setup()
    renderRoute('/admin/faqs')

    await user.click(await screen.findByRole('button', { name: 'Move Where are you? up' }))
    await waitFor(() => expect(jsonBody(fetchMock, 'PUT', '/api/v1/admin/faqs/order')).toEqual({ ids: ['f2', 'f1'] }))

    await user.click(screen.getByRole('button', { name: 'Publish' }))
    await waitFor(() => expect(jsonBody(fetchMock, 'PATCH', '/api/v1/admin/faqs/f2')).toEqual({ status: 'published' }))
  })
})
