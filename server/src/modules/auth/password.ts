import { compare, hash } from 'bcryptjs';
import { config } from '../../config/env.js';

/** bcrypt cost. Lower in tests only, so the suite stays fast. */
const BCRYPT_ROUNDS = config.env === 'test' ? 4 : 12;

export const MIN_PASSWORD_LENGTH = 12;
/** bcrypt ignores everything after 72 bytes, so longer passwords would be silently truncated. */
export const MAX_PASSWORD_BYTES = 72;

const WEAK_SUBSTRINGS = ['password', 'happie', 'foundation', 'qwerty', '123456', 'admin'];

/**
 * Length-based policy (NIST SP 800-63B style): long passwords and no obvious
 * patterns, rather than "must contain a symbol" rules.
 * Returns human-readable problems; empty means OK. Never echoes the password.
 */
export function passwordProblems(password: string, email: string): string[] {
  const problems: string[] = [];
  const lower = password.toLowerCase();
  const localPart = email.split('@')[0]?.toLowerCase() ?? '';

  if ([...password].length < MIN_PASSWORD_LENGTH) {
    problems.push(`must be at least ${MIN_PASSWORD_LENGTH} characters`);
  }
  if (Buffer.byteLength(password, 'utf8') > MAX_PASSWORD_BYTES) {
    problems.push(`must be at most ${MAX_PASSWORD_BYTES} bytes`);
  }
  if (/^(.)\1*$/su.test(password)) {
    problems.push('must not be a single repeated character');
  }
  if (localPart.length >= 3 && lower.includes(localPart)) {
    problems.push('must not contain the email address');
  }
  const weak = WEAK_SUBSTRINGS.find((word) => lower.includes(word));
  if (weak) problems.push(`must not contain common words like "${weak}"`);

  return problems;
}

export function hashPassword(password: string): Promise<string> {
  return hash(password, BCRYPT_ROUNDS);
}

export function verifyPassword(password: string, passwordHash: string): Promise<boolean> {
  return compare(password, passwordHash);
}

let dummyHash: Promise<string> | undefined;
/** Hash compared against when the email is unknown, so timing doesn't reveal it. */
export function getDummyHash(): Promise<string> {
  dummyHash ??= hash('dummy-password-for-constant-time', BCRYPT_ROUNDS);
  return dummyHash;
}
