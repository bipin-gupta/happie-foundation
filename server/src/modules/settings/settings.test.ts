import { describe, expect, it } from 'vitest';
import request from 'supertest';
import { createApp } from '../../app.js';
import { useTestDb } from '../../test/db.js';
import { SettingsModel } from './settings.model.js';

useTestDb();

const app = createApp();

const fullSettings = {
  upiId: 'test-upi',
  payeeName: 'Test Payee',
  qrImage: { url: 'https://img.example/qr.png', publicId: 'secret/qr' },
  bankDetails: {
    accountName: 'INTERNAL-NAME',
    accountNumber: 'INTERNAL-0000',
    ifsc: 'INTERNAL-IFSC',
    bankName: 'INTERNAL-BANK',
  },
  fcraRegistered: false,
  donationNotice: { en: 'Notice', hi: 'सूचना' },
  socialLinks: [{ platform: 'facebook' as const, url: 'https://social.example/x' }],
  contactDetails: { email: 'Test@Example.org', phone: '000', address: { en: 'Somewhere' } },
};

describe('GET /api/v1/settings/public', () => {
  it('returns 404 when settings are not configured', async () => {
    const res = await request(app).get('/api/v1/settings/public');
    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('NOT_FOUND');
  });

  it('returns exactly the public fields', async () => {
    await SettingsModel.create(fullSettings);

    const res = await request(app).get('/api/v1/settings/public');

    expect(res.status).toBe(200);
    expect(res.body.data).toEqual({
      payeeName: 'Test Payee',
      upiId: 'test-upi',
      qrImage: { url: 'https://img.example/qr.png' },
      donationNotice: 'Notice',
      fcraRegistered: false,
      socialLinks: [{ platform: 'facebook' as const, url: 'https://social.example/x' }],
      contactDetails: { email: 'test@example.org', phone: '000', address: 'Somewhere' },
    });
  });

  it('never exposes bank details, asset ids or internal fields', async () => {
    await SettingsModel.create(fullSettings);

    const body = JSON.stringify((await request(app).get('/api/v1/settings/public')).body);

    for (const secret of ['INTERNAL', 'bankDetails', 'secret/qr', 'publicId', '_id', 'singleton', 'createdAt']) {
      expect(body, secret).not.toContain(secret);
    }
  });

  it('localises the donation notice with English fallback', async () => {
    await SettingsModel.create(fullSettings);
    const hi = await request(app).get('/api/v1/settings/public?lang=hi');
    const mr = await request(app).get('/api/v1/settings/public?lang=mr');
    expect(hi.body.data.donationNotice).toBe('सूचना');
    expect(mr.body.data.donationNotice).toBe('Notice');
  });

  it('returns nulls for unset optional fields', async () => {
    await SettingsModel.create({});
    const res = await request(app).get('/api/v1/settings/public');
    expect(res.body.data).toEqual({
      payeeName: null,
      upiId: null,
      qrImage: null,
      donationNotice: null,
      fcraRegistered: false,
      socialLinks: [],
      contactDetails: { email: null, phone: null, address: null },
    });
  });
});

describe('settings singleton', () => {
  it('allows only one settings document', async () => {
    await SettingsModel.create({});
    await expect(SettingsModel.create({})).rejects.toThrow(/duplicate key/);
  });
});
