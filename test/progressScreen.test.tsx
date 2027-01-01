import { screen, within } from '@testing-library/react'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { answer, follow } from './learner'
import { renderApp, type User } from './renderApp'

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date(2027, 2, 1, 12))
})
afterEach(() => {
  vi.useRealTimers()
})

const openExam = (user: User) => follow(user, 'Example Certification', 'Example Exam One')

/** Practises both Questions of Objective 1.1 from the Exam's screen, and returns there. */
async function practise1_1(user: User, answers: [string, string]) {
  await user.click(await screen.findByRole('link', { name: /Widgets/ }))
  await user.click(await screen.findByRole('link', { name: 'Practise 1.1' }))
  for (const [index, option] of answers.entries()) {
    await answer(user, option)
    const last = index === answers.length - 1
    await user.click(await screen.findByRole('button', { name: last ? 'Finish Practice' : 'Next Question' }))
  }
  await user.click(await screen.findByRole('link', { name: 'Done' }))
  await user.click(screen.getByRole('link', { name: 'Example Exam One' }))
}

const RIGHT: [string, string] = ['It widgets', 'The sprocket']
const ONE_RIGHT: [string, string] = ['It widgets', 'The flange']

const openProgress = (user: User) => follow(user, 'Progress')

/** The days in the graph's table, as the text of each row. */
function days() {
  const table = screen.getByRole('table', { name: 'Correct answers by day' })
  return within(table)
    .getAllByRole('row')
    .slice(1)
    .map((row) =>
      within(row)
        .getAllByRole('cell')
        .map((cell) => cell.textContent),
    )
}

const date = (day: number) => new Date(2027, 2, day).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })

test('the Progress screen says so when nothing has been answered', async () => {
  const { user } = renderApp()
  await openExam(user)
  await openProgress(user)

  expect(await screen.findByText(/No Attempts yet/)).toBeInTheDocument()
  expect(screen.queryByRole('table')).not.toBeInTheDocument()
})

test('the graph shows the share of Points earned on each day the learner answered', async () => {
  const { user } = renderApp()
  await openExam(user)
  await practise1_1(user, ONE_RIGHT)
  vi.setSystemTime(new Date(2027, 2, 4, 12))
  await practise1_1(user, RIGHT)
  await openProgress(user)

  await screen.findByRole('table', { name: 'Correct answers by day' })
  expect(days()).toEqual([
    [date(1), '50%', '1 of 2'],
    [date(4), '100%', '2 of 2'],
  ])
  // The latest day is read out until another is chosen.
  expect(screen.getByRole('status')).toHaveTextContent(`${date(4)}: 100% correct`)
  await user.click(screen.getByRole('button', { name: `${date(1)}: 50% correct, 1 of 2 Points` }))
  expect(screen.getByRole('status')).toHaveTextContent(`${date(1)}: 50% correct`)
})

test('an Objective shows as doing well from 80% Mastery over at least 3 Attempts', async () => {
  const { user } = renderApp()
  await openExam(user)
  await practise1_1(user, RIGHT)
  await openProgress(user)
  // 100%, but only 2 Attempts.
  const doingWell = await screen.findByRole('region', { name: 'Doing well' })
  expect(within(doingWell).queryByRole('listitem')).not.toBeInTheDocument()

  await user.click(screen.getByRole('link', { name: 'Example Exam One' }))
  await practise1_1(user, RIGHT)
  await openProgress(user)
  const [row] = await within(await screen.findByRole('region', { name: 'Doing well' })).findAllByRole('listitem')
  expect(row).toHaveTextContent('1.1')
  expect(row).toHaveTextContent('Mastery 100%')
  expect(row).toHaveTextContent('Coverage 100%')
})
