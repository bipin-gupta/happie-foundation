import { describe, expect, it } from 'vitest';
import { hashPassword, passwordProblems, verifyPassword } from './password.js';

const EMAIL = 'trustee@example.org';

describe('passwordProblems', () => {
  it('accepts a long passphrase', () => {
    expect(passwordProblems('river lantern mango 42', EMAIL)).toEqual([]);
  });

  it.each([
    ['short1!', /at least 12/],
    ['aaaaaaaaaaaaaaaa', /repeated/],
    ['trustee-is-my-name', /email/],
    ['MyPassword2026!!', /common words/],
    ['happie-foundation-2026', /common words/],
    ['€'.repeat(25), /72 bytes/], // 25 chars but 75 bytes
  ])('rejects %j', (password, problem) => {
    expect(passwordProblems(password, EMAIL).join('; ')).toMatch(problem);
  });

  it('never includes the password in its messages', () => {
    const password = 'admin-secret';
    expect(passwordProblems(password, EMAIL).join(' ')).not.toContain(password);
  });
});

describe('hashPassword / verifyPassword', () => {
  it('hashes with bcrypt and verifies', async () => {
    const hash = await hashPassword('river lantern mango 42');
    expect(hash).toMatch(/^\$2[aby]\$/);
    expect(hash).not.toContain('river');
    expect(await verifyPassword('river lantern mango 42', hash)).toBe(true);
    expect(await verifyPassword('river lantern mango 43', hash)).toBe(false);
  });
});
