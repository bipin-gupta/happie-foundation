import '@testing-library/jest-dom/vitest'
import { afterEach, beforeEach, vi } from 'vitest'
import { cleanup } from '@testing-library/react'
import '../i18n'
import { mockApi } from './mockApi'

// Default: API healthy, nobody signed in. Tests override with mockApi()/mockSignedIn().
beforeEach(() => {
  mockApi()
})

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})
