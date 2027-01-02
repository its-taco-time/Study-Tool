import { screen, within } from '@testing-library/react'
import { beforeEach, expect, test } from 'vitest'
import { type Exam, type LoadedLibrary, loadedLibrary } from '@/content/library'
import type { Question } from '@/content/questions'
import { follow } from './learner'
import { rightOrWrong } from './libraries'
import { renderApp, type User } from './renderApp'

beforeEach(() => localStorage.clear())

/** An Exam with one Domain, holding two harder Questions and two others. */
function library({ harder = true } = {}): LoadedLibrary {
  const questions: Question[] = ['Easy one', 'Easy two', 'Hard one', 'Hard two'].map((name) => ({
    ...rightOrWrong(name.replace(' ', '-'), `${name}?`),
    ...(harder && name.startsWith('Hard') && { harder: true }),
  }))
  const exam: Exam = {
    code: 'MCK-100',
    name: 'Mock Subject',
    questionLimit: 4,
    timeLimitMinutes: 90,
    passMark: 675,
    scale: { min: 100, max: 900 },
    domains: [
      {
        number: '1.0',
        name: 'Widgets',
        weighting: 100,
        objectives: [{ number: '1.1', text: 'Explain Widgets', questions }],
      },
    ],
  }
  return loadedLibrary([{ id: 'mock', name: 'Mock Certification', exams: [exam] }])
}

const openMockExam = (user: User) => follow(user, 'Mock Certification', 'Mock Subject', 'Mock Exam')

const checkbox = () => screen.findByRole('checkbox', { name: 'Harder Questions only' })

const start = (user: User) => user.click(screen.getByRole('button', { name: 'Start Mock Exam' }))

async function answer(user: User) {
  const prompt = screen.getByText(/^(Easy|Hard) (one|two)\?$/).textContent!
  await user.click(screen.getByRole('radio', { name: 'Right' }))
  await user.click(screen.getByRole('button', { name: 'Submit answer' }))
  return prompt
}

test('a harder-only Mock Exam asks only the harder Questions, and its result and history say so', async () => {
  const { user } = renderApp({ library: library() })
  await openMockExam(user)
  await user.click(await checkbox())
  expect(screen.getByRole('note', { name: 'Shorter Mock Exam' })).toHaveTextContent('too few harder Questions')
  await start(user)

  const prompts = [await answer(user), await answer(user)]
  expect(prompts.sort()).toEqual(['Hard one?', 'Hard two?'])
  await user.click(screen.getByRole('button', { name: 'Submit Mock Exam' }))

  const result = await screen.findByRole('region', { name: 'Mock Exam result' })
  expect(result).toHaveTextContent('Harder Questions only')
  await user.click(within(result).getByRole('link', { name: 'Done' }))
  await follow(user, 'Mock Exam')
  const history = await screen.findByRole('list', { name: 'Past results' })
  expect(history).toHaveTextContent('Harder Questions only')
})

test('the choice is kept, and a resumed Mock Exam stays harder-only', async () => {
  const first = renderApp({ library: library() })
  await openMockExam(first.user)
  await first.user.click(await checkbox())
  await start(first.user)
  await answer(first.user)
  first.unmount()

  const { user } = renderApp({ library: library() })
  await openMockExam(user)
  expect(await screen.findByText(/Mock Subject, harder Questions only/)).toBeInTheDocument()
  await user.click(screen.getByRole('button', { name: 'Discard' }))
  expect(await checkbox()).toBeChecked()
})

test('an Exam with no harder Questions does not offer the choice', async () => {
  localStorage.setItem('study-tool-harder-only', 'true')
  const { user } = renderApp({ library: library({ harder: false }) })
  await openMockExam(user)

  expect(await screen.findByText(/^4 Questions in/)).toBeInTheDocument()
  expect(screen.queryByRole('checkbox', { name: 'Harder Questions only' })).not.toBeInTheDocument()
})
