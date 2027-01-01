import { screen, within } from '@testing-library/react'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { answer, follow } from './learner'
import { renderApp, type User } from './renderApp'

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date(2027, 0, 1, 20, 0))
})

afterEach(() => {
  vi.useRealTimers()
})

const WIDGET = 'What does a widget do?'
const TURN = 'Which part turns a widget?'

async function openExam(user: User) {
  await follow(user, 'Example Certification', 'Example Exam One')
  await screen.findByRole('heading', { name: 'Example Exam One' })
}

/** Practises Objective 1.1 from the Exam screen, choosing each answer in turn, then goes back to it. */
async function practise1_1(user: User, answers: string[]) {
  await follow(user, 'Widgets', 'Practise 1.1')
  for (const [index, option] of answers.entries()) {
    await answer(user, option)
    const last = index === answers.length - 1
    await user.click(await screen.findByRole('button', { name: last ? 'Finish Practice' : 'Next Question' }))
  }
  await user.click(await screen.findByRole('link', { name: 'Done' }))
  await user.click(await screen.findByRole('link', { name: 'Example Exam One' }))
}

/** Reopens the app on a later day, on the Exam screen. */
async function reopenOn(day: number, hour = 8) {
  vi.setSystemTime(new Date(2027, 0, day, hour, 0))
  const app = renderApp()
  await openExam(app.user)
  return app
}

const review = () => screen.findByRole('region', { name: 'Review' })

test('a new learner is not offered a review', async () => {
  const { user, settled } = renderApp()
  await openExam(user)
  await settled()
  expect(screen.queryByRole('region', { name: 'Review' })).not.toBeInTheDocument()
})

test('a missed Question comes back after three days, and leaves once answered right', async () => {
  const first = renderApp()
  await openExam(first.user)
  await practise1_1(first.user, ['Nothing at all', 'The sprocket'])
  expect(
    await within(await review()).findByText('1 missed Question comes back later. The next is due in 3 days.'),
  ).toBeInTheDocument()
  first.unmount()

  const early = await reopenOn(3, 23)
  expect(await within(await review()).findByText(/due in 1 day\./)).toBeInTheDocument()
  expect(within(await review()).queryByRole('link', { name: /missed/ })).not.toBeInTheDocument()
  early.unmount()

  const { user } = await reopenOn(4)
  await user.click(await screen.findByRole('link', { name: 'Review 1 missed Question' }))
  expect(await screen.findByRole('heading', { name: 'Practice: Mistake review' })).toBeInTheDocument()
  expect(await screen.findByText(WIDGET)).toBeInTheDocument()
  expect(screen.getByText('Question 1 of 1')).toBeInTheDocument()
  expect(screen.queryByText(TURN)).not.toBeInTheDocument()
  await answer(user, 'It widgets')
  await user.click(await screen.findByRole('button', { name: 'Finish Practice' }))
  await user.click(await screen.findByRole('link', { name: 'Done' }))

  expect(await within(await review()).findByText('No missed Questions to review.')).toBeInTheDocument()
})

test('a Question missed again waits another three days', async () => {
  const first = renderApp()
  await openExam(first.user)
  await practise1_1(first.user, ['Nothing at all', 'The sprocket'])
  first.unmount()

  const { user } = await reopenOn(5)
  await user.click(await screen.findByRole('link', { name: 'Review 1 missed Question' }))
  await answer(user, 'Nothing at all')
  await user.click(await screen.findByRole('button', { name: 'Finish Practice' }))
  await user.click(await screen.findByRole('link', { name: 'Done' }))

  expect(await within(await review()).findByText(/due in 3 days\./)).toBeInTheDocument()
})

test('an unfinished review can be resumed', async () => {
  const first = renderApp()
  await openExam(first.user)
  await practise1_1(first.user, ['Nothing at all', 'The flange'])
  first.unmount()

  const second = await reopenOn(4)
  await second.user.click(await screen.findByRole('link', { name: 'Review 2 missed Questions' }))
  await answer(second.user, 'It widgets')
  await second.user.click(await screen.findByRole('button', { name: 'Next Question' }))
  second.unmount()

  vi.setSystemTime(new Date(2027, 0, 4, 9, 0))
  const third = renderApp()
  expect(await screen.findByText('Example Exam One: Mistake review. Question 2 of 2.')).toBeInTheDocument()
  await third.user.click(screen.getByRole('button', { name: 'Resume' }))
  expect(await screen.findByText(TURN)).toBeInTheDocument()
  expect(screen.getByText('Question 2 of 2')).toBeInTheDocument()
})
