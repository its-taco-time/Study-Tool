import { act, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { type Exam, type LoadedLibrary, loadedLibrary } from '@/content/library'
import type { Question } from '@/content/questions'
import { openLearnerStore } from '@/storage/learnerStore'
import { follow } from './learner'
import { rightOrWrong } from './libraries'
import { renderApp, type User } from './renderApp'

/** Single-answer choice Questions named after their Domain, such as "Widgets question 1". "Right" is correct. */
function questions(domain: string, count: number): Question[] {
  return Array.from({ length: count }, (_, index) =>
    rightOrWrong(`${domain}-${index + 1}`, `${domain} question ${index + 1}`),
  )
}

/** A Library with one Exam: at most 10 Questions, Widgets 70% and Gadgets 30%, with the given Questions in each. */
function libraryWith(widgets: number, gadgets: number, facts: Partial<Exam> = {}): LoadedLibrary {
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
  return loadedLibrary([{ id: 'mock', name: 'Mock Certification', exams: [exam, other] }])
}

async function openMockExam(user: User) {
  await follow(user, 'Mock Certification', 'Mock Subject', 'Mock Exam')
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

const goTo = (user: User, number: number) =>
  user.click(screen.getByRole('button', { name: new RegExp(`^Question ${number}(,|$)`) }))

/** Ends the Mock Exam from the review screen, which comes after the last Question. */
const submitMockExam = (user: User) => user.click(screen.getByRole('button', { name: 'Submit Mock Exam' }))

const result = () => screen.findByRole('region', { name: 'Mock Exam result' })

test("a Mock Exam has the Exam's Question limit, spread across Domains by weighting, from that Exam only", async () => {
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
  await submitMockExam(user)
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
  await submitMockExam(user)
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

  await submitMockExam(user)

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
  await submitMockExam(user)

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
  await submitMockExam(user)
  expect(await result()).toHaveTextContent('66.6%')
})

test('each answer is recorded as an Attempt when the Mock Exam is submitted', async () => {
  const { user, unmount } = renderApp({ library: libraryWith(12, 8) })
  await startMockExam(user)
  const prompts: string[] = []
  for (let number = 1; number <= 10; number++) prompts.push(await answer(user, number === 1 ? 'Wrong' : 'Right'))
  await submitMockExam(user)
  await result()
  unmount()

  const attempts = await openLearnerStore().attempts()
  expect(attempts.map((attempt) => attempt.questionId.replace('-', ' question '))).toEqual(prompts)
  expect(attempts[0]).toMatchObject({ answer: 'wrong', pointsEarned: 0, pointsAvailable: 1 })
  expect(attempts[1]).toMatchObject({ answer: 'right', pointsEarned: 1, pointsAvailable: 1 })
  expect(new Set(attempts.map((attempt) => attempt.sessionId)).size).toBe(1)
})

test('the learner can jump to any Question and change an answer, and only the last answer counts', async () => {
  const { user, unmount } = renderApp({ library: libraryWith(12, 8) })
  await startMockExam(user)
  await goTo(user, 7)
  expect(screen.getByText('Question 7 of 10')).toBeInTheDocument()
  await answer(user, 'Wrong')
  expect(screen.getByText('Question 8 of 10')).toBeInTheDocument()

  await user.click(screen.getByRole('button', { name: 'Previous' }))
  expect(screen.getByText('Question 7 of 10')).toBeInTheDocument()
  expect(screen.getByRole('radio', { name: 'Wrong' })).toBeChecked()
  // Selecting is enough: moving on without "Submit answer" keeps the change.
  await user.click(screen.getByRole('radio', { name: 'Right' }))
  await user.click(screen.getByRole('button', { name: 'Next' }))
  await goTo(user, 7)
  expect(screen.getByRole('radio', { name: 'Right' })).toBeChecked()

  await user.click(screen.getByRole('button', { name: 'Review answers' }))
  await submitMockExam(user)
  const shown = await result()
  expect(shown).toHaveTextContent('1 of 10 Points')
  expect(shown).toHaveTextContent('9 Questions were not answered')
  unmount()
  const attempts = await openLearnerStore().attempts()
  expect(attempts.map((attempt) => attempt.answer)).toEqual(['right'])
})

test('the learner can Mark a Question for Review, and clear the mark', async () => {
  const { user } = renderApp({ library: libraryWith(12, 8) })
  await startMockExam(user)
  await goTo(user, 3)
  await user.click(screen.getByRole('button', { name: 'Mark for Review' }))
  await goTo(user, 4)
  expect(screen.getByRole('button', { name: 'Mark for Review' })).toHaveAttribute('aria-pressed', 'false')
  expect(screen.getByRole('button', { name: 'Question 3, unanswered, Marked for Review' })).toBeInTheDocument()

  await goTo(user, 3)
  const mark = screen.getByRole('button', { name: 'Mark for Review' })
  expect(mark).toHaveAttribute('aria-pressed', 'true')
  await user.click(mark)
  expect(mark).toHaveAttribute('aria-pressed', 'false')
  expect(screen.getByRole('button', { name: 'Question 3, unanswered' })).toBeInTheDocument()
})

test('the review screen lists unanswered and Marked for Review Questions, and each one opens from it', async () => {
  const { user } = renderApp({ library: libraryWith(12, 12, { questionLimit: 4 }) })
  await startMockExam(user)
  await answer(user, 'Right')
  await user.click(screen.getByRole('button', { name: 'Mark for Review' }))
  await answer(user, 'Right')
  const third = screen.getByText(/ question \d+$/).textContent!
  await user.click(screen.getByRole('button', { name: 'Next' }))
  await answer(user, 'Right')

  // The last Question leads to the review screen, not to the result.
  const listed = (name: string) => within(screen.getByRole('region', { name })).queryAllByRole('listitem')
  expect(screen.queryByRole('region', { name: 'Mock Exam result' })).not.toBeInTheDocument()
  expect(listed('Unanswered')).toHaveLength(1)
  expect(listed('Unanswered')[0]).toHaveTextContent(third)
  expect(listed('Marked for Review')).toHaveLength(1)
  expect(listed('Marked for Review')[0]).toHaveTextContent('2.')

  await user.click(within(listed('Unanswered')[0]!).getByRole('button'))
  expect(screen.getByText('Question 3 of 4')).toBeInTheDocument()
  await answer(user, 'Right')
  await goTo(user, 2)
  await user.click(screen.getByRole('button', { name: 'Mark for Review' }))
  await user.click(screen.getByRole('button', { name: 'Review answers' }))
  expect(listed('Unanswered')).toHaveLength(0)
  expect(listed('Marked for Review')).toHaveLength(0)
  await submitMockExam(user)
  expect(await result()).toHaveTextContent('4 of 4 Points')
})

test('focus moves to the top of each new Question and of the review screen', async () => {
  const { user } = renderApp({ library: libraryWith(12, 8) })
  await startMockExam(user)
  await goTo(user, 10)
  expect(screen.getByRole('heading', { name: 'Question 10 of 10' })).toHaveFocus()
  await answer(user, 'Right')
  expect(screen.getByRole('heading', { name: 'Review' })).toHaveFocus()
})

test('a double click on "Back to Question" stays on that Question', async () => {
  const { user } = renderApp({ library: libraryWith(12, 8) })
  await startMockExam(user)
  await user.click(screen.getByRole('button', { name: 'Review answers' }))
  const back = screen.getByRole('button', { name: 'Back to Question 1' })
  await user.dblClick(back)
  expect(screen.getByText('Question 1 of 10')).toBeInTheDocument()
})

describe('answers of every Interaction Type are kept when the learner moves on without submitting them', () => {
  /** A Mock Exam of two Questions: the given one, and a single-answer choice Question to move to. */
  async function startWith(question: Question) {
    const library = libraryWith(1, 1, { questionLimit: 2 })
    const [widgets, gadgets] = library.certifications[0]!.exams[0]!.domains
    widgets!.weighting = gadgets!.weighting = 50
    widgets!.objectives[0]!.questions = [question]
    const { user, unmount } = renderApp({ library })
    await startMockExam(user)
    if (!screen.queryByText(question.prompt)) await user.click(screen.getByRole('button', { name: 'Next' }))
    const number = Number(/Question (\d)/.exec(screen.getByText(/^Question \d of 2$/).textContent!)![1])
    const leaveAndReturn = async () => {
      await goTo(user, 3 - number)
      await goTo(user, number)
      expect(screen.getByText(question.prompt)).toBeInTheDocument()
    }
    const status = () =>
      screen.getByRole('button', { name: new RegExp(`^Question ${number},`) }).getAttribute('aria-label')
    return { library, user, unmount, leaveAndReturn, status: () => status()!.split(', ')[1] }
  }
  const base = { id: 'mixed-1', objective: '1.1', explanation: 'Because.' }

  test('multiple-answer choice counts as answered only with the full number chosen', async () => {
    const options = ['Ant', 'Bee', 'Cat'].map((text) => ({ id: text, text, explanation: 'No.' }))
    const { user, leaveAndReturn, status } = await startWith({
      ...base,
      type: 'multiple-answer-choice',
      prompt: 'Which are insects?',
      choose: 2,
      options,
      answer: ['Ant', 'Bee'],
    })
    await user.click(screen.getByRole('checkbox', { name: 'Ant' }))
    await leaveAndReturn()
    expect(screen.getByRole('checkbox', { name: 'Ant' })).toBeChecked()
    expect(status()).toBe('unanswered')
    await user.click(screen.getByRole('checkbox', { name: 'Bee' }))
    await leaveAndReturn()
    expect(screen.getByRole('checkbox', { name: 'Bee' })).toBeChecked()
    expect(status()).toBe('answered')
  })

  test('marks and part-way answers are still there when the Mock Exam is resumed', async () => {
    const options = ['Ant', 'Bee', 'Cat'].map((text) => ({ id: text, text, explanation: 'No.' }))
    const { library, user, unmount, status } = await startWith({
      ...base,
      type: 'multiple-answer-choice',
      prompt: 'Which are insects?',
      choose: 2,
      options,
      answer: ['Ant', 'Bee'],
    })
    await user.click(screen.getByRole('checkbox', { name: 'Bee' }))
    await user.click(screen.getByRole('button', { name: 'Mark for Review' }))
    unmount()

    const reopened = renderApp({ library })
    await reopened.user.click(await screen.findByRole('button', { name: 'Resume' }))
    // It opens at the Question the learner had moved to, not only at one they had answered.
    expect(await screen.findByText('Which are insects?')).toBeInTheDocument()
    expect(screen.getByRole('checkbox', { name: 'Bee' })).toBeChecked()
    expect(screen.getByRole('button', { name: 'Mark for Review' })).toHaveAttribute('aria-pressed', 'true')
    expect(status()).toBe('unanswered')
  })

  test('a Mock Exam saved before marks and part-way answers were kept can still be resumed', async () => {
    const library = libraryWith(12, 8)
    await openLearnerStore().saveMockExam({
      sessionId: 'older',
      certificationId: 'mock',
      examCode: 'MCK-100',
      questionIds: ['Widgets-1', 'Gadgets-1'],
      answers: [{ questionId: 'Widgets-1', answer: 'right', answeredAt: new Date().toISOString() }],
      position: 1,
      timeUsed: 1000,
    })
    const { user } = renderApp({ library })
    await user.click(await screen.findByRole('button', { name: 'Resume' }))
    expect(await screen.findByRole('button', { name: 'Question 1, answered' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Question 2, unanswered' })).toBeInTheDocument()
  })

  const entries = (...ids: string[]) => ids.map((id) => ({ id, text: `Entry ${id}`, explanation: 'No.' }))
  const multiple: Question = {
    ...base,
    type: 'multiple-answer-choice',
    prompt: 'Changed?',
    choose: 2,
    options: entries('b', 'c', 'd'),
    answer: ['b', 'c'],
  }
  const ordered: Question = {
    ...base,
    type: 'ordering',
    prompt: 'Changed?',
    items: entries('b', 'a', 'c'),
    answer: ['a', 'b', 'c'],
  }
  const task = (id: string) => ({
    id,
    type: 'single-answer-choice' as const,
    prompt: `Task ${id}?`,
    options: entries('x', 'y'),
    answer: 'x',
  })
  const scenario: Question = { ...base, type: 'performance-based', prompt: 'Changed?', tasks: [task('t1'), task('t2')] }

  test.each([
    ['is now of another Interaction Type', ordered, 'a'],
    ['lost an option that was chosen', multiple, ['a', 'b']],
    ['gained an item to put in order', ordered, ['a', 'b']],
    ['is now a scenario with other Tasks', scenario, { other: 'x' }],
    ['gained a Task', scenario, { t1: 'x' }],
  ])(
    'a Question is unanswered in a resumed Mock Exam if an app update means that it %s',
    async (_, question, given) => {
      const library = libraryWith(12, 8)
      await openLearnerStore().saveMockExam({
        sessionId: 'before',
        certificationId: 'mock',
        examCode: 'MCK-100',
        questionIds: ['Widgets-1', 'Gadgets-1'],
        answers: [
          { questionId: 'Widgets-1', answer: given, complete: true, answeredAt: new Date().toISOString() },
          { questionId: 'Gadgets-1', answer: 'right', complete: true, answeredAt: new Date().toISOString() },
        ],
        position: 0,
        timeUsed: 1000,
      })
      library.certifications[0]!.exams[0]!.domains[0]!.objectives[0]!.questions[0] = { ...question, id: 'Widgets-1' }
      const { user } = renderApp({ library })
      await user.click(await screen.findByRole('button', { name: 'Resume' }))
      expect(await screen.findByText('Changed?')).toBeInTheDocument()
      expect(screen.getByRole('button', { name: 'Question 1, unanswered' })).toBeInTheDocument()
      expect(screen.getByRole('button', { name: 'Question 2, answered' })).toBeInTheDocument()
    },
  )

  test('matching counts as answered only with every target filled', async () => {
    const { user, leaveAndReturn, status } = await startWith({
      ...base,
      type: 'matching',
      prompt: 'Match each animal to its sound.',
      targets: [
        { id: 'cat', text: 'Cat' },
        { id: 'dog', text: 'Dog' },
      ],
      options: [
        { id: 'purr', text: 'Purr' },
        { id: 'bark', text: 'Bark' },
      ],
      answer: [
        { target: 'cat', option: 'purr' },
        { target: 'dog', option: 'bark' },
      ],
    })
    await user.click(screen.getByRole('button', { name: 'Purr' }))
    await user.click(screen.getByRole('button', { name: 'Place Purr on Cat' }))
    await leaveAndReturn()
    expect(screen.getByRole('button', { name: 'Remove Purr from Cat' })).toBeInTheDocument()
    expect(status()).toBe('unanswered')
    await user.click(screen.getByRole('button', { name: 'Bark' }))
    await user.click(screen.getByRole('button', { name: 'Place Bark on Dog' }))
    await leaveAndReturn()
    expect(screen.getByRole('button', { name: 'Remove Bark from Dog' })).toBeInTheDocument()
    expect(status()).toBe('answered')
  })

  const ordering: Question = {
    ...base,
    type: 'ordering',
    prompt: 'Put the numbers in order.',
    items: [
      { id: 'two', text: 'Two' },
      { id: 'one', text: 'One' },
    ],
    answer: ['one', 'two'],
  }

  test('ordering counts as answered once the learner moves an item', async () => {
    const { user, leaveAndReturn, status } = await startWith(ordering)
    await leaveAndReturn()
    expect(status()).toBe('unanswered')
    await user.click(screen.getByRole('button', { name: 'Move One up' }))
    await leaveAndReturn()
    const items = within(screen.getByRole('list', { name: 'Items' })).getAllByRole('listitem')
    expect(items[0]).toHaveTextContent('One')
    expect(status()).toBe('answered')
  })

  test('ordering counts as answered once the learner submits the order it started with', async () => {
    const { user, status } = await startWith(ordering)
    await user.click(screen.getByRole('button', { name: 'Submit answer' }))
    expect(status()).toBe('answered')
  })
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

  test("counts down from the Exam's time limit", async () => {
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

  test('runs on while the learner is on the review screen, and counts an answer that was selected but not submitted', async () => {
    const { user } = renderApp({ library: libraryWith(12, 8) })
    await startMockExam(user)
    await user.click(screen.getByRole('radio', { name: 'Right' }))
    await user.click(screen.getByRole('button', { name: 'Review answers' }))
    pass(90 * 60)
    const shown = await result()
    expect(shown).toHaveTextContent('Time ran out')
    expect(shown).toHaveTextContent('1 of 10 Points')
  })

  /** The offer to resume or discard an unfinished Mock Exam. */
  const offer = () => screen.findByRole('region', { name: 'Unfinished Mock Exam' })

  test('a Mock Exam cut short is resumed at the same Question, with its answers and the same time left', async () => {
    const library = libraryWith(12, 8)
    const first = renderApp({ library })
    await startMockExam(first.user)
    const prompts: string[] = []
    for (let number = 1; number <= 3; number++) {
      pass(1)
      prompts.push(await answer(first.user, 'Right'))
    }
    const next = screen.getByText(/ question \d+$/).textContent!
    pass(58)
    expect(screen.getByRole('timer')).toHaveTextContent('88:59')
    first.unmount()

    // The time the app is closed does not count.
    pass(3 * 60 * 60)
    const second = renderApp({ library })
    expect(await offer()).toHaveTextContent('Mock Subject. Question 4 of 10, with 88:59 left.')
    await second.user.click(within(await offer()).getByRole('button', { name: 'Resume' }))

    expect(await screen.findByRole('timer')).toHaveTextContent('88:59')
    expect(screen.getByText('Question 4 of 10')).toBeInTheDocument()
    expect(screen.getByText(next)).toBeInTheDocument()
    expect(screen.queryByRole('region', { name: 'Unfinished Mock Exam' })).not.toBeInTheDocument()
    pass(1)
    expect(screen.getByRole('timer')).toHaveTextContent('88:58')

    for (let number = 4; number <= 10; number++) {
      pass(1)
      prompts.push(await answer(second.user, 'Right'))
    }
    await submitMockExam(second.user)
    expect(await result()).toHaveTextContent('10 of 10 Points')
    second.unmount()

    const attempts = await openLearnerStore().attempts()
    expect(attempts.map((attempt) => attempt.questionId.replace('-', ' question '))).toEqual(prompts)
    expect(new Set(attempts.map((attempt) => attempt.sessionId)).size).toBe(1)
    await expectNoOffer(library)
  })

  test('progress is saved after every answer, without waiting for the app to close', async () => {
    const { user } = renderApp({ library: libraryWith(12, 8) })
    await startMockExam(user)
    pass(5)
    await answer(user, 'Wrong')

    expect(await openLearnerStore().unfinishedMockExam()).toMatchObject({
      position: 1,
      answers: [{ answer: 'wrong' }],
      timeUsed: 5000,
    })
  })

  test('the time used is saved while the learner thinks, in case the app is killed', async () => {
    const { user } = renderApp({ library: libraryWith(12, 8) })
    await startMockExam(user)
    pass(25)
    expect(await openLearnerStore().unfinishedMockExam()).toMatchObject({ position: 0, timeUsed: 20_000 })
  })

  test('the clock stops while the app is in the background', async () => {
    const visibility = vi.spyOn(document, 'visibilityState', 'get')
    const show = (state: DocumentVisibilityState) => {
      visibility.mockReturnValue(state)
      act(() => void document.dispatchEvent(new Event('visibilitychange')))
    }
    try {
      const { user } = renderApp({ library: libraryWith(12, 8) })
      await startMockExam(user)
      pass(60)
      show('hidden')
      pass(2 * 60 * 60)
      expect(screen.queryByRole('region', { name: 'Mock Exam result' })).not.toBeInTheDocument()
      show('visible')
      pass(1)
      expect(screen.getByRole('timer')).toHaveTextContent('88:59')
    } finally {
      visibility.mockRestore()
    }
  })

  test('the clock does not count time the device was asleep', async () => {
    const { user } = renderApp({ library: libraryWith(12, 8) })
    await startMockExam(user)
    pass(60)
    // Asleep, no ticks come and the browser may not say that the app was hidden.
    vi.setSystemTime(Date.now() + 2 * 60 * 60 * 1000)
    pass(1)
    expect(screen.queryByRole('region', { name: 'Mock Exam result' })).not.toBeInTheDocument()
    expect(screen.getByRole('timer')).toHaveTextContent(/^88:5\d$/)
  })

  test('an offer taken at launch does not come back with the Back button', async () => {
    const library = libraryWith(12, 8)
    const first = renderApp({ library })
    await startMockExam(first.user)
    await answer(first.user, 'Right')
    first.unmount()

    const second = renderApp({ library })
    await second.user.click(within(await offer()).getByRole('button', { name: 'Resume' }))
    await screen.findByText('Question 2 of 10')
    act(() => window.history.back())
    await screen.findByRole('heading', { name: 'Certifications' })
    expect(screen.queryByRole('region', { name: 'Unfinished Mock Exam' })).not.toBeInTheDocument()
  })

  test('answers keep their own times when the learner practises before finishing the Mock Exam', async () => {
    const { user, unmount } = renderApp({
      library: libraryWith(12, 12, {
        questionLimit: 2,
        domains: libraryWith(1, 1).certifications[0]!.exams[0]!.domains,
      }),
    })
    const answeredAt: string[] = []
    await startMockExam(user)
    pass(1)
    answeredAt.push(new Date().toISOString())
    await answer(user, 'Right')

    await user.click(screen.getByRole('link', { name: 'Mock Subject' }))
    await follow(user, 'Widgets', 'Practise 1.1')
    await screen.findByText('Question 1 of 1')
    pass(60)
    answeredAt.push(new Date().toISOString())
    await answer(user, 'Right')

    await user.click(screen.getByRole('link', { name: 'Mock Subject' }))
    await user.click(await screen.findByRole('link', { name: 'Mock Exam' }))
    await user.click(within(await offer()).getByRole('button', { name: 'Resume' }))
    await screen.findByText('Question 2 of 2')
    pass(60)
    answeredAt.push(new Date().toISOString())
    await answer(user, 'Right')
    await submitMockExam(user)
    await result()
    unmount()

    const attempts = await openLearnerStore().attempts()
    expect(attempts.map((attempt) => attempt.answeredAt)).toEqual(answeredAt)
  })

  test('a resumed Mock Exam still ends when its time runs out', async () => {
    const library = libraryWith(12, 8)
    const first = renderApp({ library })
    await startMockExam(first.user)
    await answer(first.user, 'Right')
    pass(89 * 60)
    first.unmount()

    const second = renderApp({ library })
    await second.user.click(within(await offer()).getByRole('button', { name: 'Resume' }))
    await screen.findByRole('timer')
    pass(60)
    expect(await result()).toHaveTextContent('9 Questions were not answered')
    second.unmount()
    expect(await openLearnerStore().attempts()).toHaveLength(1)
    await expectNoOffer(library)
  })

  test('a discarded Mock Exam is not offered again, and its answers are not Attempts', async () => {
    const library = libraryWith(12, 8)
    const first = renderApp({ library })
    await startMockExam(first.user)
    await answer(first.user, 'Right')
    first.unmount()

    const second = renderApp({ library })
    await second.user.click(within(await offer()).getByRole('button', { name: 'Discard' }))
    await waitFor(() => expect(screen.queryByRole('region', { name: 'Unfinished Mock Exam' })).not.toBeInTheDocument())
    await openMockExam(second.user)
    expect(await screen.findByRole('button', { name: 'Start Mock Exam' })).toBeInTheDocument()
    second.unmount()

    expect(await openLearnerStore().attempts()).toEqual([])
    await expectNoOffer(library)
  })

  test('a new Mock Exam cannot silently replace an unfinished one, even from another Exam', async () => {
    const { user } = renderApp({ library: libraryWith(12, 8) })
    await startMockExam(user)
    await answer(user, 'Right')
    await user.click(screen.getByRole('link', { name: 'Mock Certification' }))
    await follow(user, 'Other Subject', 'Mock Exam')

    expect(await offer()).toHaveTextContent('Mock Subject. Question 2 of 10')
    expect(screen.queryByRole('button', { name: 'Start Mock Exam' })).not.toBeInTheDocument()
    await user.click(within(await offer()).getByRole('button', { name: 'Resume' }))
    expect(await screen.findByRole('heading', { name: 'Mock Exam: Mock Subject' })).toBeInTheDocument()
    expect(await screen.findByText('Question 2 of 10')).toBeInTheDocument()
  })

  test('reloading a resumed Mock Exam offers it again from the latest Question', async () => {
    const library = libraryWith(12, 8)
    const first = renderApp({ library })
    await startMockExam(first.user)
    await answer(first.user, 'Right')
    first.unmount()

    const second = renderApp({ library })
    await second.user.click(within(await offer()).getByRole('button', { name: 'Resume' }))
    await screen.findByText('Question 2 of 10')
    await answer(second.user, 'Right')
    second.unmount()

    const third = renderApp({ library, reload: true })
    expect(await offer()).toHaveTextContent('Question 3 of 10')
    expect(screen.getAllByRole('button', { name: 'Resume' })).toHaveLength(1)
    await third.user.click(screen.getByRole('button', { name: 'Resume' }))
    expect(await screen.findByText('Question 3 of 10')).toBeInTheDocument()
  })

  test('a Mock Exam is not offered once an app update has removed one of its Questions', async () => {
    const first = renderApp({ library: libraryWith(7, 3) })
    await startMockExam(first.user)
    await answer(first.user, 'Right')
    first.unmount()
    await expectNoOffer(libraryWith(6, 3))
  })

  /** Opens the app again, and checks that it has no Mock Exam to resume. */
  async function expectNoOffer(library: LoadedLibrary) {
    const { unmount, settled } = renderApp({ library })
    await settled()
    expect(screen.queryByRole('region', { name: 'Unfinished Mock Exam' })).not.toBeInTheDocument()
    unmount()
  }
})
