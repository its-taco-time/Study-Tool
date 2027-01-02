import { screen, within } from '@testing-library/react'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import type { Question } from '@/content/questions'
import { answer, follow, practise } from './learner'
import { libraryWith, rightOrWrong } from './libraries'
import { renderApp, type User } from './renderApp'

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date(2027, 2, 1, 12))
})
afterEach(() => {
  vi.useRealTimers()
})

const names = { certification: 'Mock Certification', exam: 'Mock Subject', domain: 'Widgets' }

/** One standard and one harder Question. */
const questions: Question[] = [
  rightOrWrong('easy', 'Easy one?'),
  { ...rightOrWrong('hard', 'Hard one?'), harder: true },
]

async function practiseBoth(user: User, answers: [string, string]) {
  await follow(user, 'Widgets', 'Practise 1.1')
  await practise(user, answers)
  await user.click(screen.getByRole('link', { name: 'Mock Subject' }))
}

/** The graph's table, as the text of each row, with its headings. */
const rows = () =>
  within(screen.getByRole('table', { name: 'Correct answers by day' }))
    .getAllByRole('row')
    .map((row) => [...row.children].map((cell) => cell.textContent))

const date = new Date(2027, 2, 1).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })

test('harder Questions are graphed as their own set of data', async () => {
  const { user } = renderApp({ library: libraryWith(names, questions) })
  await follow(user, 'Mock Certification', 'Mock Subject')
  // Practice may serve the two in either order, so both are answered the same way.
  await practiseBoth(user, ['Right', 'Right'])
  await follow(user, 'Progress')

  await screen.findByRole('table', { name: 'Correct answers by day' })
  expect(rows()).toEqual([
    ['Day', 'Questions', 'Correct', 'Points'],
    [date, 'Standard', '100%', '1 of 1'],
    [date, 'Harder', '100%', '1 of 1'],
  ])
  expect(screen.getByRole('list', { name: 'Lines on the graph' })).toHaveTextContent('StandardHarder')
  expect(screen.getByRole('status')).toHaveTextContent(', Standard: 100% correct (1 of 1 Point)')
  expect(screen.getByRole('status')).toHaveTextContent(', Harder: 100% correct (1 of 1 Point)')
  expect(
    screen.getByRole('button', {
      name: `${date}: Standard 100% correct, 1 of 1 Point; Harder 100% correct, 1 of 1 Point`,
    }),
  ).toBeInTheDocument()
})

test('a day without harder Questions has only a standard figure', async () => {
  const { user } = renderApp({ library: libraryWith(names, questions) })
  await follow(user, 'Mock Certification', 'Mock Subject')
  await practiseBoth(user, ['Wrong', 'Wrong'])
  vi.setSystemTime(new Date(2027, 2, 2, 12))
  await follow(user, 'Widgets', 'Practise 1.1')
  // Answers one Question only, then leaves the session.
  await answer(user, 'Right')
  await follow(user, 'Mock Subject', 'Progress')

  await screen.findByRole('table', { name: 'Correct answers by day' })
  const secondDay = rows().slice(3)
  expect(secondDay).toHaveLength(1)
  expect(secondDay[0]?.slice(2)).toEqual(['100%', '1 of 1'])
})
