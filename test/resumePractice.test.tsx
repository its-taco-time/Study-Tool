import { screen, within } from '@testing-library/react'
import { expect, test } from 'vitest'
import { openLearnerStore } from '@/storage/learnerStore'
import { renderApp } from './renderApp'

type User = ReturnType<typeof renderApp>['user']

async function startPracticeOnObjective1_1(user: User) {
  await user.click(await screen.findByRole('link', { name: /Example Certification/ }))
  await user.click(await screen.findByRole('link', { name: /Example Exam One/ }))
  await user.click(await screen.findByRole('link', { name: /Widgets/ }))
  await user.click(await screen.findByRole('link', { name: 'Practise 1.1' }))
}

async function answer(user: User, option: string) {
  await user.click(await screen.findByRole('radio', { name: option }))
  await user.click(screen.getByRole('button', { name: 'Submit answer' }))
  await screen.findByRole('region', { name: 'Feedback' })
}

/** The offer to resume an unfinished Practice session, shown when the app opens. */
function resumeOffer() {
  return screen.findByRole('region', { name: 'Unfinished Practice' })
}

test('learner answers some Questions, the app is closed, then resumes at the same Question with the same scope', async () => {
  const first = renderApp()
  await startPracticeOnObjective1_1(first.user)
  await answer(first.user, 'It widgets')
  await first.user.click(screen.getByRole('button', { name: 'Next Question' }))
  await screen.findByText('Which part turns a widget?')
  first.unmount()

  const second = renderApp()
  const offer = await resumeOffer()
  expect(within(offer).getByText(/Example Exam One: 1\.1\. Question 2 of 2/)).toBeInTheDocument()
  await second.user.click(within(offer).getByRole('button', { name: 'Resume' }))

  expect(await screen.findByRole('heading', { name: 'Practice: 1.1' })).toBeInTheDocument()
  expect(screen.getByText('Question 2 of 2')).toBeInTheDocument()
  expect(screen.getByText('Which part turns a widget?')).toBeInTheDocument()
  expect(screen.queryByRole('region', { name: 'Unfinished Practice' })).not.toBeInTheDocument()

  await answer(second.user, 'The sprocket')
  await second.user.click(screen.getByRole('button', { name: 'Finish Practice' }))
  // The summary counts the answer given before the app was closed, too.
  expect(await screen.findByText('2 Questions answered')).toBeInTheDocument()
  await second.user.click(screen.getByRole('link', { name: 'Done' }))
  await screen.findByRole('heading', { name: 'Example Exam One' })
  second.unmount()

  const attempts = await openLearnerStore().attempts()
  expect(attempts).toEqual([
    expect.objectContaining({ questionId: 'exm-100-1.1-001', pointsEarned: 1 }),
    expect.objectContaining({ questionId: 'exm-100-1.1-002', pointsEarned: 1 }),
  ])
  expect(attempts[1]!.sessionId).toBe(attempts[0]!.sessionId)

  // A finished Practice session is not offered again.
  renderApp()
  await screen.findByRole('heading', { name: 'Certifications' })
  await new Promise((resolve) => setTimeout(resolve, 50))
  expect(screen.queryByRole('region', { name: 'Unfinished Practice' })).not.toBeInTheDocument()
})

test('a session closed straight after an answer resumes on that answer\'s feedback, without a second Attempt', async () => {
  const first = renderApp()
  await startPracticeOnObjective1_1(first.user)
  await answer(first.user, 'Nothing at all')
  first.unmount()

  const second = renderApp()
  await second.user.click(within(await resumeOffer()).getByRole('button', { name: 'Resume' }))

  const feedback = await screen.findByRole('region', { name: 'Feedback' })
  expect(screen.getByText('Question 1 of 2')).toBeInTheDocument()
  expect(within(feedback).getByText('Incorrect')).toBeInTheDocument()
  await second.user.click(within(feedback).getByRole('button', { name: 'Next Question' }))
  expect(await screen.findByText('Which part turns a widget?')).toBeInTheDocument()
  second.unmount()

  expect(await openLearnerStore().attempts()).toHaveLength(1)
})

test('discarding an unfinished session starts fresh and keeps the Attempts already recorded', async () => {
  const first = renderApp()
  await startPracticeOnObjective1_1(first.user)
  await answer(first.user, 'It widgets')
  await first.user.click(screen.getByRole('button', { name: 'Next Question' }))
  first.unmount()

  const second = renderApp()
  await second.user.click(within(await resumeOffer()).getByRole('button', { name: 'Discard' }))
  expect(screen.queryByRole('region', { name: 'Unfinished Practice' })).not.toBeInTheDocument()

  await startPracticeOnObjective1_1(second.user)
  expect(await screen.findByText('Question 1 of 2')).toBeInTheDocument()
  second.unmount()

  // Nothing is offered once the session is discarded.
  renderApp()
  await screen.findByRole('heading', { name: 'Certifications' })
  await new Promise((resolve) => setTimeout(resolve, 50))
  expect(screen.queryByRole('region', { name: 'Unfinished Practice' })).not.toBeInTheDocument()

  expect(await openLearnerStore().attempts()).toEqual([
    expect.objectContaining({ questionId: 'exm-100-1.1-001', pointsEarned: 1 }),
  ])
})
