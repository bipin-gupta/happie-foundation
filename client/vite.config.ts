/// <reference types="vitest/config" />
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig, loadEnv } from 'vite'

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  // Third arg '' loads all vars, not just VITE_*. API_PROXY_TARGET is only used
  // here in Node and is never bundled into browser code.
  const env = loadEnv(mode, process.cwd(), '')
  const apiTarget = env.API_PROXY_TARGET || 'http://localhost:8080'

  return {
    plugins: [react(), tailwindcss()],
    server: {
      port: 5173,
      // Fail instead of silently moving to 5174, which wouldn't match the
      // server's CLIENT_ORIGIN.
      strictPort: true,
      // Browser calls /api/... on the Vite origin, so it's same-origin, just like
      // the Vercel rewrite in production.
      proxy: {
        '/api': { target: apiTarget },
      },
    },
    test: {
      // Two projects: the React app (browser-like DOM) and the Vercel
      // functions in api/ (plain Node, no DOM setup).
      projects: [
        {
          extends: true,
          test: {
            name: 'app',
            environment: 'jsdom',
            setupFiles: ['./src/test/setup.ts'],
            include: ['src/**/*.test.{ts,tsx}'],
          },
        },
        {
          extends: true,
          test: { name: 'api', environment: 'node', include: ['api/**/*.test.ts'] },
        },
      ],
    },
  }
})
