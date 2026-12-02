import { describe, expect, it } from 'vitest';
import { ConfigError, loadConfig } from './env.js';

const base = {
  MONGODB_URI: 'mongodb+srv://user:pass@cluster.example.net/happie',
  CLIENT_ORIGIN: 'http://localhost:5173',
  SESSION_SECRET: 'x'.repeat(32),
};

describe('loadConfig', () => {
  it('parses a valid environment and applies defaults', () => {
    expect(loadConfig(base)).toEqual({
      env: 'development',
      isProduction: false,
      port: 8080,
      mongodbUri: base.MONGODB_URI,
      clientOrigins: ['http://localhost:5173'],
      sessionSecret: 'x'.repeat(32),
      trustProxy: false,
      cloudinary: null,
    });
  });

  it('splits comma-separated CLIENT_ORIGIN values', () => {
    const config = loadConfig({ ...base, CLIENT_ORIGIN: 'https://a.org, https://b.org' });
    expect(config.clientOrigins).toEqual(['https://a.org', 'https://b.org']);
  });

  it('fails with a message naming every missing variable', () => {
    expect(() => loadConfig({})).toThrow(ConfigError);
    expect(() => loadConfig({})).toThrow(/MONGODB_URI: is required but not set/);
    expect(() => loadConfig({})).toThrow(/CLIENT_ORIGIN: is required but not set/);
  });

  it('rejects invalid values', () => {
    expect(() => loadConfig({ ...base, MONGODB_URI: 'postgres://x' })).toThrow(/MONGODB_URI/);
    expect(() => loadConfig({ ...base, PORT: 'abc' })).toThrow(/PORT/);
    expect(() => loadConfig({ ...base, NODE_ENV: 'staging' })).toThrow(/NODE_ENV/);
  });

  it('requires a SESSION_SECRET of at least 32 characters', () => {
    const { SESSION_SECRET: _omit, ...withoutSecret } = base;
    expect(() => loadConfig(withoutSecret)).toThrow(/SESSION_SECRET: is required but not set/);
    expect(() => loadConfig({ ...base, SESSION_SECRET: 'short' })).toThrow(/SESSION_SECRET/);
  });

  it.each([
    [undefined, false],
    ['false', false],
    ['1', 1],
    ['2', 2],
    ['loopback', ['loopback']],
    ['10.0.0.1, 10.0.0.0/8', ['10.0.0.1', '10.0.0.0/8']],
  ])('parses TRUST_PROXY=%j', (value, expected) => {
    expect(loadConfig({ ...base, TRUST_PROXY: value }).trustProxy).toEqual(expected);
  });

  it('makes Cloudinary optional in development but all-or-nothing', () => {
    expect(loadConfig(base).cloudinary).toBeNull();
    expect(() => loadConfig({ ...base, CLOUDINARY_CLOUD_NAME: 'x' })).toThrow(/CLOUDINARY_API_KEY: set all three/);
    expect(
      loadConfig({ ...base, CLOUDINARY_CLOUD_NAME: 'c', CLOUDINARY_API_KEY: 'k', CLOUDINARY_API_SECRET: 's' }).cloudinary,
    ).toEqual({ cloudName: 'c', apiKey: 'k', apiSecret: 's' });
  });

  it('treats empty Cloudinary values (as in .env.example) as not set', () => {
    const empty = { CLOUDINARY_CLOUD_NAME: '', CLOUDINARY_API_KEY: '', CLOUDINARY_API_SECRET: '  ' };
    expect(loadConfig({ ...base, ...empty }).cloudinary).toBeNull();
    expect(() => loadConfig({ ...base, ...empty, NODE_ENV: 'production' })).toThrow(/is required in production/);
  });

  it('requires Cloudinary in production', () => {
    expect(() => loadConfig({ ...base, NODE_ENV: 'production' })).toThrow(/CLOUDINARY_CLOUD_NAME: is required in production/);
  });

  it('rejects TRUST_PROXY=true because it allows IP spoofing', () => {
    expect(() => loadConfig({ ...base, TRUST_PROXY: 'true' })).toThrow(/TRUST_PROXY/);
  });
});
