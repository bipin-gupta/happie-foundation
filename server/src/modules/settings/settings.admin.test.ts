import { afterEach, describe, expect, it, vi } from 'vitest';
import request from 'supertest';
import { v2 } from 'cloudinary';
import { createApp } from '../../app.js';
import { useTestDb } from '../../test/db.js';
import { auditLogs, signedInAgent } from '../../test/admin.js';
import { PNG_BYTES } from '../../test/fixtures.js';

vi.mock('cloudinary', () => import('../../test/cloudinaryMock.js'));
useTestDb();
afterEach(() => vi.clearAllMocks());

const validSettings = () => ({
  upiId: 'testpayee@okbank',
  payeeName: 'Test Payee',
  bankDetails: { accountName: 'Test Account', accountNumber: '000123456789', ifsc: 'abcd0123456', bankName: 'Test Bank' },
  fcraRegistered: false,
  donationNotice: { en: 'Notice' },
  socialLinks: [{ platform: 'instagram', url: 'https://social.example/test' }],
  contactDetails: { email: 'Hello@Example.org', phone: '000', address: { en: 'Somewhere' } },
});

describe('admin settings', () => {
  it('returns empty defaults before anything is saved', async () => {
    const agent = await signedInAgent();
    const res = await agent.get('/api/v1/admin/settings');
    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({ upiId: null, qrImage: null, bankDetails: null, fcraRegistered: false });
  });

  it('saves settings (normalising IFSC and email) and the public endpoint reflects them', async () => {
    const agent = await signedInAgent();
    const res = await agent.put('/api/v1/admin/settings').send(validSettings());

    expect(res.status).toBe(200);
    expect(res.body.data.bankDetails.ifsc).toBe('ABCD0123456');
    expect(res.body.data.contactDetails.email).toBe('hello@example.org');

    const pub = await request(createApp()).get('/api/v1/settings/public');
    expect(pub.body.data).toMatchObject({ upiId: 'testpayee@okbank', payeeName: 'Test Payee' });
    expect(JSON.stringify(pub.body)).not.toContain('000123456789');
  });

  it('audits field names only, never values such as bank details', async () => {
    const agent = await signedInAgent();
    await agent.put('/api/v1/admin/settings').send(validSettings());
    const [log] = await auditLogs('settings.update');

    expect(log?.metadata.fields).toEqual(expect.arrayContaining(['upiId', 'bankDetails']));
    const serialised = JSON.stringify(log);
    for (const value of ['000123456789', 'testpayee@okbank', 'ABCD0123456']) expect(serialised).not.toContain(value);
  });

  it.each([
    [{ upiId: 'not a upi id' }, 'upiId'],
    [{ bankDetails: { ...validSettings().bankDetails, ifsc: 'BAD' } }, 'bankDetails.ifsc'],
    [{ bankDetails: { ...validSettings().bankDetails, accountNumber: '12ab' } }, 'bankDetails.accountNumber'],
    [{ socialLinks: [{ platform: 'facebook', url: 'http://insecure.example' }] }, 'socialLinks.0.url'],
    [{ socialLinks: [{ platform: 'myspace', url: 'https://x.example' }] }, 'socialLinks.0.platform'],
    [{ contactDetails: { email: 'nope', phone: null, address: null } }, 'contactDetails.email'],
    [{ fcraRegistered: 'yes' }, 'fcraRegistered'],
  ])('rejects invalid settings (%#)', async (override, path) => {
    const agent = await signedInAgent();
    const res = await agent.put('/api/v1/admin/settings').send({ ...validSettings(), ...override });
    expect(res.status).toBe(400);
    expect(res.body.error.details.map((d: { path: string }) => d.path)).toContain(path);
  });

  it('accepts clearing optional fields', async () => {
    const agent = await signedInAgent();
    const res = await agent.put('/api/v1/admin/settings').send({
      ...validSettings(),
      upiId: null,
      bankDetails: null,
      donationNotice: null,
      socialLinks: [],
      contactDetails: { email: '', phone: '', address: null },
    });
    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({ upiId: null, bankDetails: null, contactDetails: { email: null, phone: null } });
  });

  it('uploads, replaces and removes the QR image, deleting old assets', async () => {
    const agent = await signedInAgent();
    const first = await agent
      .put('/api/v1/admin/settings/qr')
      .attach('image', PNG_BYTES, { filename: 'qr.png', contentType: 'image/png' });
    expect(first.status).toBe(200);
    const firstId = first.body.data.qrImage.publicId as string;
    expect(firstId).toMatch(/^happie\/settings\//);

    const pub = await request(createApp()).get('/api/v1/settings/public');
    expect(pub.body.data.qrImage).toEqual({ url: first.body.data.qrImage.url });

    await agent.put('/api/v1/admin/settings/qr').attach('image', PNG_BYTES, { filename: 'qr2.png', contentType: 'image/png' });
    expect(v2.uploader.destroy).toHaveBeenCalledWith(firstId, expect.anything());

    const removed = await agent.delete('/api/v1/admin/settings/qr');
    expect(removed.body.data.qrImage).toBeNull();
    expect((await agent.delete('/api/v1/admin/settings/qr')).status).toBe(404);

    expect((await auditLogs()).map((l) => l.action)).toEqual(['settings.qr.upload', 'settings.qr.upload', 'settings.qr.remove']);
  });
});
