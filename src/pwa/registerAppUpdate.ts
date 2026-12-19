import { registerSW } from 'virtual:pwa-register'
import type { AppUpdate } from './appUpdate'

/** How often an open app asks the server for a new version. */
const CHECK_INTERVAL_MS = 60 * 60 * 1000

/**
 * Registers the service worker that keeps the app and the Question Bank on the device.
 * A new version downloads in the background and waits; it is switched to only through `apply`,
 * so the app never reloads on its own.
 */
export function registerAppUpdate(): AppUpdate {
  let ready = false
  const listeners = new Set<() => void>()

  const updateServiceWorker = registerSW({
    onNeedRefresh() {
      ready = true
      listeners.forEach((listener) => listener())
    },
    onRegisteredSW(_url, registration) {
      if (!registration) return
      setInterval(() => {
        // Fails when offline; the next check tries again.
        registration.update().catch(() => {})
      }, CHECK_INTERVAL_MS)
    },
  })

  return {
    onReady(listener) {
      listeners.add(listener)
      if (ready) listener()
      return () => {
        listeners.delete(listener)
      }
    },
    apply() {
      void updateServiceWorker(true)
    },
  }
}
