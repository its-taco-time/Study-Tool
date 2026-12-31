import { act, screen, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import type { Exam, Library } from '@/content/library'
import type { Question } from '@/content/questions'
import { openLearnerStore } from '@/storage/learnerStore'
import { renderApp } from './renderApp'

type User = ReturnType<typeof renderApp>['user']

/** Single-answer choice Questions named after their Domain, such as "Widgets question 1". "Right" is correct. */
function questions(domain: string, count: number): Question[] {
  return Array.from({ length: count }, (_, index) => ({
    id: `${domain}-${index + 1}`,
    objective: '1.1',
    type: 'single-answer-choice',
    prompt: `${domain} question ${index + 1}`,
    explanation: 'The right one is right.',
    options: [
      { id: 'right', text: 'Right' },
      { id: 'wrong', text: 'Wrong', explanation: 'It is wrong.' },
    ],
    answer: 'right',
  }))
}

/** A Library with one Exam: at most 10 Questions, Widgets 70% and Gadgets 30%, with the given Questions in each. */
function libraryWith(widgets: number, gadgets: number, facts: Partial<Exam> = {}): Library {
  const domain = (number: string, name: string, weighting: number, count: number) => ({
    number: `${number}.0`,
    name,
    weighting,
    objectives: [{ number: `${number}.1`, text: `Explain ${name}`, questions: questions(name, count) }],
  })
  const exam: Exam = {
    code: 'MCK-100',
    name: 'Mock Subject',
    questionLimit: 10,
    timeLimitMinutes: 90,
    passMark: 675,
    scale: { min: 100, max: 900 },
    domains: [domain('1', 'Widgets', 70, widgets), domain('2', 'Gadgets', 30, gadgets)],
    ...facts,
  }
  const other: Exam = { ...exam, code: 'MCK-200', name: 'Other Subject', domains: [domain('1', 'Gizmos', 100, 20)] }
  return { certifications: [{ id: 'mock', name: 'Mock Certification', exams: [exam, other] }] }
}

async function openMockExam(user: User) {
  await user.click(await screen.findByRole('link', { name: /Mock Certification/ }))
  await user.click(await screen.findByRole('link', { name: /Mock Subject/ }))
  await user.click(await screen.findByRole('link', { name: 'Mock Exam' }))
}

async function startMockExam(user: User) {
  await openMockExam(user)
  await user.click(await screen.findByRole('button', { name: 'Start Mock Exam' }))
}

/** Answers the Question on screen, and returns its prompt. */
async function answer(user: User, option: 'Right' | 'Wrong') {
  const prompt = screen.getByText(/ question \d+$/).textContent!
  await user.click(screen.getByRole('radio', { name: option }))
  await user.click(screen.getByRole('button', { name: 'Submit answer' }))
  return prompt
}

const result = () => screen.findByRole('region', { name: 'Mock Exam result' })

test('a Mock Exam has the Exam\'s Question limit, spread across Domains by weighting, from that Exam only', async () => {
  const { user } = renderApp({ library: libraryWith(12, 8) })
  await openMockExam(user)
  await screen.findByRole('button', { name: 'Start Mock Exam' })
  expect(screen.queryByRole('note', { name: 'Shorter Mock Exam' })).not.toBeInTheDocument()
  await user.click(screen.getByRole('button', { name: 'Start Mock Exam' }))

  const prompts: string[] = []
  for (let number = 1; number <= 10; number++) {
    expect(screen.getByText(`Question ${number} of 10`)).toBeInTheDocument()
    prompts.push(await answer(user, 'Right'))
  }
  await result()

  expect(new Set(prompts).size).toBe(10)
  expect(prompts.filter((prompt) => prompt.startsWith('Widgets'))).toHaveLength(7)
  expect(prompts.filter((prompt) => prompt.startsWith('Gadgets'))).toHaveLength(3)
})

test('a short Domain scales the whole Mock Exam down to what the weightings allow, with a warning', async () => {
  // Two Gadgets Questions are 30% of at most 8 (2.4 rounds down to 2, and 9 would need 3), which leaves 6 Widgets.
  const { user } = renderApp({ library: libraryWith(12, 2) })
  await openMockExam(user)

  const warning = await screen.findByRole('note', { name: 'Shorter Mock Exam' })
  expect(warning).toHaveTextContent('8 Questions instead of 10')
  expect(warning).toHaveTextContent('Gadgets')
  expect(warning).not.toHaveTextContent('Widgets')
  await user.click(screen.getByRole('button', { name: 'Start Mock Exam' }))

  const prompts: string[] = []
  for (let number = 1; number <= 8; number++) {
    expect(screen.getByText(`Question ${number} of 8`)).toBeInTheDocument()
    prompts.push(await answer(user, 'Right'))
  }
  await result()
  expect(prompts.filter((prompt) => prompt.startsWith('Widgets'))).toHaveLength(6)
  expect(prompts.filter((prompt) => prompt.startsWith('Gadgets'))).toHaveLength(2)
})

test('a Mock Exam cannot start while a Domain has no Questions', async () => {
  const { user } = renderApp({ library: libraryWith(12, 0) })
  await openMockExam(user)

  expect(await screen.findByText(/no Questions yet for: Gadgets/)).toBeInTheDocument()
  expect(screen.queryByRole('button', { name: 'Start Mock Exam' })).not.toBeInTheDocument()
})

test('the result shows the percentage of Points, an estimated scaled score and a pass, with no feedback before it', async () => {
  const { user } = renderApp({ library: libraryWith(12, 8) })
  await startMockExam(user)
  for (let number = 1; number <= 10; number++) {
    await answer(user, number <= 8 ? 'Right' : 'Wrong')
    expect(screen.queryByRole('region', { name: 'Feedback' })).not.toBeInTheDocument()
    expect(screen.queryByText(/correct|The right one is right/i)).not.toBeInTheDocument()
  }

  // 80% of the way from 100 to 900 is 740, above the pass mark of 675.
  const shown = await result()
  expect(shown).toHaveTextContent('80%')
  expect(shown).toHaveTextContent('8 of 10 Points')
  expect(shown).toHaveTextContent('Estimated score: 740')
  expect(within(shown).getByText('Pass')).toBeInTheDocument()
  expect(within(shown).queryByText('Fail')).not.toBeInTheDocument()
})

test.each([
  { right: 6, passMark: 580, verdict: 'Pass' },
  { right: 6, passMark: 581, verdict: 'Fail' },
])('an estimated score of 580 against a pass mark of $passMark is a $verdict', async ({ right, passMark, verdict }) => {
  const { user } = renderApp({ library: libraryWith(12, 8, { passMark }) })
  await startMockExam(user)
  for (let number = 1; number <= 10; number++) await answer(user, number <= right ? 'Right' : 'Wrong')

  const shown = await result()
  expect(shown).toHaveTextContent('Estimated score: 580')
  expect(within(shown).getByText(verdict)).toBeInTheDocument()
})

test('the percentage never reads higher than what was earned', async () => {
  const { user } = renderApp({ library: libraryWith(12, 12, { questionLimit: 3 }) })
  await startMockExam(user)
  await answer(user, 'Right')
  await answer(user, 'Right')
  await answer(user, 'Wrong')
  expect(await result()).toHaveTextContent('66.6%')
})

test('each answer is recorded as an Attempt when the Mock Exam is submitted', async () => {
  const { user, unmount } = renderApp({ library: libraryWith(12, 8) })
  await startMockExam(user)
  const prompts: string[] = []
  for (let number = 1; number <= 10; number++) prompts.push(await answer(user, number === 1 ? 'Wrong' : 'Right'))
  await result()
  unmount()

  const attempts = await openLearnerStore().attempts()
  expect(attempts.map((attempt) => attempt.questionId.replace('-', ' question '))).toEqual(prompts)
  expect(attempts[0]).toMatchObject({ answer: 'wrong', pointsEarned: 0, pointsAvailable: 1 })
  expect(attempts[1]).toMatchObject({ answer: 'right', pointsEarned: 1, pointsAvailable: 1 })
  expect(new Set(attempts.map((attempt) => attempt.sessionId)).size).toBe(1)
})

describe('the countdown', () => {
  beforeEach(() => {
    // Only the clock and the countdown's ticks are fake, so storage and clicks still run in real time.
    vi.useFakeTimers({ toFake: ['Date', 'setInterval', 'clearInterval'] })
  })
  afterEach(() => {
    vi.useRealTimers()
  })

  const pass = (seconds: number) => act(() => vi.advanceTimersByTime(seconds * 1000))

  test('counts down from the Exam\'s time limit', async () => {
    const { user } = renderApp({ library: libraryWith(12, 8) })
    await startMockExam(user)
    expect(screen.getByRole('timer')).toHaveTextContent('90:00')
    pass(61)
    expect(screen.getByRole('timer')).toHaveTextContent('88:59')
  })

  test('submits the Mock Exam when time runs out: unanswered Questions score zero and are not Attempts', async () => {
    const { user, unmount } = renderApp({ library: libraryWith(12, 8) })
    await startMockExam(user)
    const answeredAt: string[] = []
    for (let number = 1; number <= 4; number++) {
      pass(60)
      answeredAt.push(new Date().toISOString())
      await answer(user, 'Right')
    }
    pass(86 * 60 - 1)
    expect(screen.getByText('Question 5 of 10')).toBeInTheDocument()
    pass(1)

    const shown = await result()
    expect(shown).toHaveTextContent('Time ran out')
    expect(shown).toHaveTextContent('4 of 10 Points')
    expect(shown).toHaveTextContent('6 Questions were not answered')
    expect(shown).toHaveTextContent('Estimated score: 420')
    expect(within(shown).getByText('Fail')).toBeInTheDocument()
    pass(60)
    unmount()

    const attempts = await openLearnerStore().attempts()
    // Each Attempt holds when its Question was answered, not when the Mock Exam was submitted.
    expect(attempts.map((attempt) => attempt.answeredAt)).toEqual(answeredAt)
  })
})
