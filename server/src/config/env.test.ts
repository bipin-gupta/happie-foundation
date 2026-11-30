import { describe, expect, it } from 'vitest';
import { ConfigError, loadConfig } from './env.js';

const base = {
  MONGODB_URI: 'mongodb+srv://user:pass@cluster.example.net/happie',
  CLIENT_ORIGIN: 'http://localhost:5173',
};

describe('loadConfig', () => {
  it('parses a valid environment and applies defaults', () => {
    expect(loadConfig(base)).toEqual({
      env: 'development',
      isProduction: false,
      port: 8080,
      mongodbUri: base.MONGODB_URI,
      clientOrigins: ['http://localhost:5173'],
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
});
