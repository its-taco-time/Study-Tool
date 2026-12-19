import 'fake-indexeddb/auto'
import '@testing-library/jest-dom/vitest'
import { cleanup } from '@testing-library/react'
import { afterEach, beforeEach } from 'vitest'

beforeEach(() => {
  // Each test opens the app fresh, at its start screen.
  window.location.hash = ''
})

afterEach(() => {
  cleanup()
})
