import { screen, within } from '@testing-library/react'
import { expect, test } from 'vitest'
import type { Library } from '@/content/library'
import { openLearnerStore } from '@/storage/learnerStore'
import { renderApp, testLibrary } from './renderApp'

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
  const last = renderApp()
  await last.settled()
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
  const last = renderApp()
  await last.settled()
  expect(screen.queryByRole('region', { name: 'Unfinished Practice' })).not.toBeInTheDocument()

  expect(await openLearnerStore().attempts()).toEqual([
    expect.objectContaining({ questionId: 'exm-100-1.1-001', pointsEarned: 1 }),
  ])
})

/** Closes Practice on the whole Exam at its second Question, reopens the app, resumes, and moves on to the third. */
async function resumeAndReachThirdQuestion() {
  const first = renderApp()
  await first.user.click(await screen.findByRole('link', { name: /Example Certification/ }))
  await first.user.click(await screen.findByRole('link', { name: /Example Exam One/ }))
  await first.user.click(await screen.findByRole('link', { name: 'Practise the whole Exam' }))
  await answer(first.user, 'It widgets')
  await first.user.click(screen.getByRole('button', { name: 'Next Question' }))
  first.unmount()

  const second = renderApp()
  await second.user.click(within(await resumeOffer()).getByRole('button', { name: 'Resume' }))
  await answer(second.user, 'The sprocket')
  await second.user.click(screen.getByRole('button', { name: 'Next Question' }))
  await screen.findByText('Question 3 of 4')
  return second
}

test('reloading a resumed session keeps the latest Question, so no Attempt is repeated', async () => {
  const resumed = await resumeAndReachThirdQuestion()
  resumed.unmount()

  const { user } = renderApp({ reload: true })
  expect(await screen.findByText('Question 3 of 4')).toBeInTheDocument()
  // The session is already on screen, so there is nothing to offer.
  expect(screen.queryByRole('region', { name: 'Unfinished Practice' })).not.toBeInTheDocument()
  await user.click(screen.getByRole('checkbox', { name: 'A spanner' }))
  await user.click(screen.getByRole('checkbox', { name: 'A screwdriver' }))
  await user.click(screen.getByRole('button', { name: 'Submit answer' }))
  await screen.findByRole('region', { name: 'Feedback' })

  const attempts = await openLearnerStore().attempts()
  expect(attempts.map((attempt) => attempt.questionId)).toEqual(['exm-100-1.1-001', 'exm-100-1.1-002', 'exm-100-1.2-001'])
  expect(new Set(attempts.map((attempt) => attempt.sessionId)).size).toBe(1)
})

test('going Back from a resumed session offers it again from the latest Question', async () => {
  const { user } = await resumeAndReachThirdQuestion()

  window.history.back()
  const offer = await resumeOffer()
  expect(within(offer).getByText(/Question 3 of 4/)).toBeInTheDocument()
  await user.click(within(offer).getByRole('button', { name: 'Resume' }))
  expect(await screen.findByText('Question 3 of 4')).toBeInTheDocument()
})

test('going Back from a resumed session that the learner ended does not offer it again', async () => {
  const { user, settled } = await resumeAndReachThirdQuestion()
  await user.click(screen.getByRole('button', { name: 'End Practice' }))
  await screen.findByText('2 Questions answered')

  window.history.back()
  await screen.findByRole('heading', { name: 'Certifications' })
  await settled()
  expect(screen.queryByRole('region', { name: 'Unfinished Practice' })).not.toBeInTheDocument()
})

test('going Back then Forward returns to a resumed session at the latest Question', async () => {
  await resumeAndReachThirdQuestion()

  window.history.back()
  await screen.findByRole('heading', { name: 'Certifications' })
  window.history.forward()
  expect(await screen.findByText('Question 3 of 4')).toBeInTheDocument()
})

test('a resumed session that the learner ended does not open again after a reload', async () => {
  const resumed = await resumeAndReachThirdQuestion()
  await resumed.user.click(screen.getByRole('button', { name: 'End Practice' }))
  await screen.findByText('2 Questions answered')
  resumed.unmount()

  const { user } = renderApp({ reload: true })
  // A new session starts, with the Questions not answered yet first.
  expect(await screen.findByText('Question 1 of 4')).toBeInTheDocument()
  expect(screen.getByText('Which tools are needed to install a widget?')).toBeInTheDocument()
  expect(screen.queryByRole('region', { name: 'Unfinished Practice' })).not.toBeInTheDocument()
  await user.click(screen.getByRole('button', { name: 'End Practice' }))
  expect(await screen.findByText('0 Questions answered')).toBeInTheDocument()
})

test('an offered session can still be resumed after answering a Question of a new one below it', async () => {
  const first = renderApp()
  await startPracticeOnObjective1_1(first.user)
  await answer(first.user, 'It widgets')
  await first.user.click(screen.getByRole('button', { name: 'Next Question' }))
  first.unmount()

  // The reload starts a new session, and offers the one it cut short.
  const second = renderApp({ reload: true })
  await resumeOffer()
  await answer(second.user, 'The sprocket')
  await second.user.click(within(await resumeOffer()).getByRole('button', { name: 'Resume' }))
  expect(await screen.findByText('Question 2 of 2')).toBeInTheDocument()
  await answer(second.user, 'The sprocket')
  await second.user.click(screen.getByRole('button', { name: 'Finish Practice' }))
  expect(await screen.findByText('2 Questions answered')).toBeInTheDocument()
})

test('changing the scope in the address starts a new session on that scope', async () => {
  window.location.hash = '#/example-certification/EXM-100/practice?objective=1.1'
  // As in a browser, an address typed by hand brings no router state with it.
  window.history.replaceState(null, '')
  const { user } = renderApp({ reload: true })
  await answer(user, 'It widgets')
  await user.click(screen.getByRole('button', { name: 'Next Question' }))
  await screen.findByText('Question 2 of 2')

  window.location.hash = '#/example-certification/EXM-100/practice?objective=1.2'
  expect(await screen.findByRole('heading', { name: 'Practice: 1.2' })).toBeInTheDocument()
  expect(await screen.findByText('Which tools are needed to install a widget?')).toBeInTheDocument()
})

/** The test content after an app update that removed some Questions from Objective 1.1. */
function libraryWithout(...questionIds: string[]): Library {
  const library = testLibrary()
  const objective = library.certifications[0]!.exams[0]!.domains[0]!.objectives[0]!
  objective.questions = objective.questions.filter((question) => !questionIds.includes(question.id))
  return library
}

test('a session resumes at the same Question after an app update removed an earlier one', async () => {
  const resumed = await resumeAndReachThirdQuestion()
  resumed.unmount()

  const { user } = renderApp({ library: libraryWithout('exm-100-1.1-001') })
  const offer = await resumeOffer()
  expect(within(offer).getByText(/Question 2 of 3/)).toBeInTheDocument()
  await user.click(within(offer).getByRole('button', { name: 'Resume' }))
  expect(await screen.findByText('Question 2 of 3')).toBeInTheDocument()
  expect(screen.getByText('Which tools are needed to install a widget?')).toBeInTheDocument()
})

test('a session goes on at the next Question, not answered yet, after an app update removed the one on screen', async () => {
  const first = renderApp()
  await startPracticeOnObjective1_1(first.user)
  await answer(first.user, 'It widgets')
  first.unmount()

  const { user } = renderApp({ library: libraryWithout('exm-100-1.1-001') })
  await user.click(within(await resumeOffer()).getByRole('button', { name: 'Resume' }))
  expect(await screen.findByText('Question 1 of 1')).toBeInTheDocument()
  expect(screen.getByText('Which part turns a widget?')).toBeInTheDocument()
  expect(screen.queryByRole('region', { name: 'Feedback' })).not.toBeInTheDocument()
})

test('a session is not offered once an app update has removed every Question that was left', async () => {
  const first = renderApp()
  await startPracticeOnObjective1_1(first.user)
  await answer(first.user, 'It widgets')
  await first.user.click(screen.getByRole('button', { name: 'Next Question' }))
  await screen.findByText('Question 2 of 2')
  first.unmount()

  const { settled } = renderApp({ library: libraryWithout('exm-100-1.1-002') })
  await settled()
  expect(screen.queryByRole('region', { name: 'Unfinished Practice' })).not.toBeInTheDocument()
})

test('a Question is asked again if an app update changed how it is answered', async () => {
  const first = renderApp()
  await startPracticeOnObjective1_1(first.user)
  await answer(first.user, 'It widgets')
  first.unmount()

  const library = testLibrary()
  library.certifications[0]!.exams[0]!.domains[0]!.objectives[0]!.questions[0] = {
    id: 'exm-100-1.1-001',
    objective: '1.1',
    type: 'performance-based',
    prompt: 'A widget has stopped.',
    explanation: 'It needs a push.',
    tasks: [{ id: 'push', type: 'single-answer-choice', prompt: 'What now?', options: [{ id: 'a', text: 'Push it' }, { id: 'b', text: 'Wait', explanation: 'No.' }], answer: 'a' }],
  }
  const { user } = renderApp({ library })
  await user.click(within(await resumeOffer()).getByRole('button', { name: 'Resume' }))
  expect(await screen.findByText('A widget has stopped.')).toBeInTheDocument()
  await answer(user, 'Push it')
  await user.click(screen.getByRole('button', { name: 'End Practice' }))
  // The earlier answer was to another form of the same Question, so it is not counted as well.
  expect(await screen.findByText('1 Question answered')).toBeInTheDocument()
})
