import { render } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { App } from '@/App'
import { loadLibrary } from '@/content/library'
import { openLearnerStore } from '@/storage/learnerStore'
import type { AppUpdate } from '@/pwa/appUpdate'

/** Small content written for the tests, in the same layout as /content. */
const testContentFiles = import.meta.glob('./content/**/*.json', { eager: true, import: 'default' })

/**
 * Opens the app at its start screen, as the learner would. Each test starts with empty storage;
 * calling this again in the same test reopens the app over the same storage.
 */
export function renderApp({ update }: { update?: AppUpdate } = {}) {
  window.location.hash = ''
  const user = userEvent.setup()
  const library = loadLibrary(testContentFiles)
  const { unmount } = render(<App library={library} store={openLearnerStore()} update={update} />)
  return { user, unmount }
}
