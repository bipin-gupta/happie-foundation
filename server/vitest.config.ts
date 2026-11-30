import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts'],
    globalSetup: ['./src/test/globalSetup.ts'],
    // First run downloads a MongoDB binary for mongodb-memory-server.
    hookTimeout: 60_000,
    // Tests never read a real .env; they get safe dummy values here.
    env: {
      NODE_ENV: 'test',
      MONGODB_URI: 'mongodb://127.0.0.1:27017/happie-test',
      CLIENT_ORIGIN: 'http://localhost:5173',
      SESSION_SECRET: 'test-session-secret-that-is-long-enough-123',
    },
  },
});
