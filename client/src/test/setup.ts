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

// jsdom doesn't implement <dialog>.showModal()/close(); a minimal stand-in.
if (!HTMLDialogElement.prototype.showModal) {
  HTMLDialogElement.prototype.showModal = function showModal(this: HTMLDialogElement) {
    this.setAttribute('open', '')
  }
  HTMLDialogElement.prototype.close = function close(this: HTMLDialogElement) {
    this.removeAttribute('open')
  }
}

// jsdom has no object URLs (used for image previews).
URL.createObjectURL ??= () => 'blob:preview'
URL.revokeObjectURL ??= () => {}
