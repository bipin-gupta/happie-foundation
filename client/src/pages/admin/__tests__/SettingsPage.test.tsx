import { describe, expect, it } from 'vitest'
import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { renderRoute } from '../../../test/renderRoute'
import { callsTo, json, jsonBody, mockSignedIn } from '../../../test/mockApi'
import { makeFile, makeSettings } from '../../../test/adminFixtures'

const URL_ = '/api/v1/admin/settings'

describe('admin settings', () => {
  it('validates the UPI ID and IFSC without saving', async () => {
    const fetchMock = mockSignedIn({ [`GET ${URL_}`]: () => json({ data: makeSettings() }) })
    const user = userEvent.setup()
    renderRoute('/admin/settings')

    await user.type(await screen.findByLabelText('UPI ID'), 'not a upi')
    await user.type(screen.getByLabelText('IFSC code'), 'BAD')
    await user.click(screen.getByRole('button', { name: 'Save settings' }))

    expect(await screen.findByText('Enter a UPI ID like name@bank.')).toBeInTheDocument()
    expect(screen.getByText('Enter an IFSC code like ABCD0123456.')).toBeInTheDocument()
    expect(callsTo(fetchMock, 'PUT', URL_)).toHaveLength(0)
  })

  it('saves, sending null for empty optional fields', async () => {
    const fetchMock = mockSignedIn({
      [`GET ${URL_}`]: () => json({ data: makeSettings() }),
      [`PUT ${URL_}`]: () => json({ data: makeSettings({ upiId: 'payee@okbank' }) }),
    })
    const user = userEvent.setup()
    renderRoute('/admin/settings')

    await user.type(await screen.findByLabelText('UPI ID'), 'payee@okbank')
    await user.type(screen.getByLabelText('Payee name'), 'Test Payee')
    await user.click(screen.getByRole('button', { name: 'Add link' }))
    await user.type(screen.getByLabelText('Link'), 'https://social.example/test')
    await user.click(screen.getByRole('button', { name: 'Save settings' }))

    expect(await screen.findByText('Settings saved.')).toBeInTheDocument()
    expect(jsonBody(fetchMock, 'PUT', URL_)).toEqual({
      upiId: 'payee@okbank',
      payeeName: 'Test Payee',
      fcraRegistered: false,
      donationNotice: null,
      bankDetails: null,
      socialLinks: [{ platform: 'facebook', url: 'https://social.example/test' }],
      contactDetails: { email: null, phone: null, address: null },
    })
  })

  it('maps server errors (e.g. bankDetails.ifsc) onto the form', async () => {
    mockSignedIn({
      [`GET ${URL_}`]: () => json({ data: makeSettings() }),
      [`PUT ${URL_}`]: () =>
        json({ error: { code: 'VALIDATION_ERROR', message: 'x', details: [{ path: 'bankDetails.ifsc', message: 'Bank code rejected' }] } }, 400),
    })
    const user = userEvent.setup()
    renderRoute('/admin/settings')

    await user.type(await screen.findByLabelText('IFSC code'), 'ABCD0123456')
    await user.click(screen.getByRole('button', { name: 'Save settings' }))
    expect(await screen.findByText('Bank code rejected')).toBeInTheDocument()
  })

  it('labels bank details as internal only', async () => {
    mockSignedIn({ [`GET ${URL_}`]: () => json({ data: makeSettings() }) })
    renderRoute('/admin/settings')
    expect(await screen.findByText('Internal only: never shown on the website.')).toBeInTheDocument()
  })

  it('uploads a QR image and previews it', async () => {
    const qr = { url: 'https://res.cloudinary.test/qr.png', publicId: 'happie/settings/qr' }
    mockSignedIn({
      [`GET ${URL_}`]: () => json({ data: makeSettings() }),
      [`PUT ${URL_}/qr`]: () => json({ data: makeSettings({ qrImage: qr }) }),
    })
    const user = userEvent.setup()
    renderRoute('/admin/settings')

    await user.upload(await screen.findByLabelText('UPI QR code'), makeFile('qr.png'))
    expect(await screen.findByText('QR code saved.')).toBeInTheDocument()
    expect(screen.getByRole('img', { name: 'UPI QR code preview' })).toHaveAttribute('src', qr.url)
  })
})
