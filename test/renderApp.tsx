import { render } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { App } from '@/App'
import { loadLibrary } from '@/content/library'

/** Small content written for the tests, in the same layout as /content. */
const testContentFiles = import.meta.glob('./content/**/*.json', { eager: true, import: 'default' })

export function renderApp() {
  const user = userEvent.setup()
  const library = loadLibrary(testContentFiles)
  render(<App library={library} />)
  return { user }
}
