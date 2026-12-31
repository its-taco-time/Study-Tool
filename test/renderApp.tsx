import { render } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { App } from '@/App'
import { type Library, loadLibrary } from '@/content/library'
import { openLearnerStore } from '@/storage/learnerStore'
import type { AppUpdate } from '@/pwa/appUpdate'

/** Small content written for the tests, in the same layout as /content. */
const testContentFiles = import.meta.glob('./content/**/*.json', { eager: true, import: 'default' })

/**
 * Opens the app at its start screen, as the learner would. Each test starts with empty storage;
 * calling this again in the same test reopens the app over the same storage.
 * Pass a `library` for a test that needs other content, and `reload` to reopen the app on the same
 * screen, as when the learner reloads the page.
 */
export function renderApp({
  update,
  library = loadLibrary(testContentFiles),
  reload = false,
}: { update?: AppUpdate; library?: Library; reload?: boolean } = {}) {
  if (!reload) window.location.hash = ''
  const user = userEvent.setup()
  const { unmount } = render(<App library={library} store={openLearnerStore()} update={update} />)
  return { user, unmount }
}
