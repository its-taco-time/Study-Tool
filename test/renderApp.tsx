import { act, render } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { App } from '@/App'
import { type Library, type LoadedLibrary, loadLibrary } from '@/content/library'
import { openLearnerStore } from '@/storage/learnerStore'
import type { AppUpdate } from '@/pwa/appUpdate'

/** Small content written for the tests, in the same layout as /content. */
const testContentFiles = import.meta.glob('./content/**/*.json', { eager: true, import: 'default' })

export type User = ReturnType<typeof userEvent.setup>

/** A new copy of the test content, which a test may change. */
export function testLibrary(): LoadedLibrary {
  return loadLibrary(structuredClone(testContentFiles))
}

/**
 * Opens the app at its start screen, as the learner would. Each test starts with empty storage;
 * calling this again in the same test reopens the app over the same storage.
 * Pass a `library` for a test that needs other content, and `reload` to reopen the app on the same
 * screen, as when the learner reloads the page.
 */
export function renderApp({
  update,
  library = testLibrary(),
  reload = false,
}: { update?: AppUpdate; library?: Library; reload?: boolean } = {}) {
  if (!reload) window.location.hash = ''
  const user = userEvent.setup()
  const store = openLearnerStore()
  const { unmount } = render(<App library={library} store={store} update={update} />)

  /**
   * Waits until the app has read the sessions it could offer to resume, and shown the result. The store
   * answers in order, so a read made now ends after the app's own. Use it to check that no offer appears.
   */
  async function settled() {
    await act(async () => {
      await store.unfinishedPractice()
      await store.unfinishedMockExam()
    })
  }

  return { user, unmount, settled }
}
