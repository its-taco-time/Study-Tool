import 'fake-indexeddb/auto'
import { IDBFactory } from 'fake-indexeddb'
import '@testing-library/jest-dom/vitest'
import { cleanup } from '@testing-library/react'
import { afterEach, beforeEach } from 'vitest'
import { setDeviceToDark } from './deviceTheme'

beforeEach(() => {
  // Each test starts with nothing stored on the device.
  globalThis.indexedDB = new IDBFactory()
  localStorage.clear()
  setDeviceToDark(false)
})

afterEach(() => {
  cleanup()
})
