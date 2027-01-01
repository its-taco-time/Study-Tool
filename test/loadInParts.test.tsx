import { screen, within } from '@testing-library/react'
import { expect, test, vi } from 'vitest'
import { loadLibraryInParts } from '@/content/library'
import { openLearnerStore } from '@/storage/learnerStore'
import { answer, findFeedback, follow } from './learner'
import { renderApp } from './renderApp'

const outlineFiles = import.meta.glob(['./content/*/certification.json', './content/*/*/exam.json'], {
  eager: true,
  import: 'default',
})
const questionFiles = import.meta.glob('./content/*/*/questions/*.json', { import: 'default' })

/** The test content, loaded as the app loads the real one. It records which files were asked for. */
function libraryInParts({ failures = 0 } = {}) {
  const asked: string[] = []
  const files = Object.fromEntries(
    Object.entries(questionFiles).map(([path, load]) => [
      path,
      async () => {
        asked.push(path)
        if (failures-- > 0) throw new Error('No connection')
        return load()
      },
    ]),
  )
  const library = loadLibraryInParts(outlineFiles, files)
  const examsAsked = () => [...new Set(asked.map((path) => /EXM-\d+/.exec(path)![0]))]
  return { library, asked, examsAsked }
}

test('the app loads the Questions of the Exam the learner opens, and no others, once', async () => {
  const { library, asked, examsAsked } = libraryInParts()
  const { user } = renderApp({ library })

  await follow(user, 'Example Certification')
  await screen.findByRole('link', { name: /Example Exam One/ })
  expect(asked).toEqual([])

  await follow(user, 'Example Exam One', 'Widgets', 'Practise 1.1')
  await answer(user, 'It widgets')
  await findFeedback()
  expect(examsAsked()).toEqual(['EXM-100'])
  expect(asked).toHaveLength(new Set(asked).size)
})

test('Questions that fail to load are reported, and loaded on the next visit', async () => {
  vi.spyOn(console, 'error').mockImplementation(() => {})
  const { library } = libraryInParts({ failures: 1 })
  const { user } = renderApp({ library })

  await follow(user, 'Example Certification', 'Example Exam One')
  expect(await screen.findByRole('alert')).toHaveTextContent('The Questions could not be loaded.')

  await follow(user, 'Go to Certifications', 'Example Certification', 'Example Exam One')
  expect(await screen.findByRole('list', { name: 'Domains' })).toBeInTheDocument()
})

test('an unfinished Practice session is offered after its Exam is loaded', async () => {
  const first = renderApp({ library: libraryInParts().library })
  await follow(first.user, 'Example Certification', 'Example Exam One', 'Widgets', 'Practise 1.1')
  await answer(first.user, 'It widgets')
  await findFeedback()
  first.unmount()

  const { library, examsAsked } = libraryInParts()
  const second = renderApp({ library })
  const offer = await screen.findByRole('region', { name: 'Unfinished Practice' })
  expect(examsAsked()).toEqual(['EXM-100'])
  await second.user.click(within(offer).getByRole('button', { name: 'Resume' }))
  expect(await screen.findByRole('heading', { name: 'Practice: 1.1' })).toBeInTheDocument()
})

test('a Report shows its Question, whichever Exam holds it', async () => {
  await openLearnerStore().recordReport({ questionId: 'exm-100-1.1-001', note: 'Wrong answer' })
  const { library } = libraryInParts()
  const { user } = renderApp({ library })

  await follow(user, 'Reports')
  expect(await screen.findByText('What does a widget do?')).toBeInTheDocument()
})
