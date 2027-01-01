import { act, screen, within } from '@testing-library/react'
import { afterEach, describe, expect, test, vi } from 'vitest'
import type { Exam, Library } from '@/content/library'
import type { Question } from '@/content/questions'
import { renderApp } from './renderApp'

type User = ReturnType<typeof renderApp>['user']

/** A single-answer choice Question with the options "Right" and "Wrong". */
function choice(name: string): Question {
  return {
    id: name.toLowerCase().replaceAll(' ', '-'),
    objective: '1.1',
    type: 'single-answer-choice',
    prompt: `${name}?`,
    explanation: `Why ${name} is so.`,
    options: [
      { id: 'right', text: 'Right' },
      { id: 'wrong', text: 'Wrong', explanation: `Not ${name}.` },
    ],
    answer: 'right',
  }
}

/** A Library with two Exams, each asking every Question given: half from Widgets and half from Gadgets. */
function libraryOf(widgets: Question[], gadgets: Question[]): Library {
  const domain = (number: string, name: string, questions: Question[]) => ({
    number: `${number}.0`,
    name,
    weighting: 50,
    objectives: [{ number: `${number}.1`, text: `Explain ${name}`, questions }],
  })
  const exam: Exam = {
    code: 'MCK-100',
    name: 'Mock Subject',
    questionLimit: widgets.length + gadgets.length,
    timeLimitMinutes: 90,
    passMark: 675,
    scale: { min: 100, max: 900 },
    domains: [domain('1', 'Widgets', widgets), domain('2', 'Gadgets', gadgets)],
  }
  const other = { ...exam, code: 'MCK-200', name: 'Other Subject' }
  return { certifications: [{ id: 'mock', name: 'Mock Certification', exams: [exam, other] }] }
}

const choices = () => libraryOf([choice('Widget one'), choice('Widget two')], [choice('Gadget one'), choice('Gadget two')])

async function openMockExam(user: User, exam = 'Mock Subject') {
  await user.click(await screen.findByRole('link', { name: /Mock Certification/ }))
  await user.click(await screen.findByRole('link', { name: new RegExp(exam) }))
  await user.click(await screen.findByRole('link', { name: 'Mock Exam' }))
}

/** Takes the Mock Exam that is open, answering "Wrong" to the Questions named and "Right" to the rest. Returns their order. */
async function takeMockExam(user: User, { wrong = [] as string[] } = {}) {
  await user.click(await screen.findByRole('button', { name: 'Start Mock Exam' }))
  const order: string[] = []
  for (let number = 1; number <= 4; number++) {
    const name = screen.getByText(/^(Widget|Gadget) (one|two)\?$/).textContent!.replace('?', '')
    order.push(name)
    await user.click(screen.getByRole('radio', { name: wrong.includes(name) ? 'Wrong' : 'Right' }))
    await user.click(screen.getByRole('button', { name: 'Submit answer' }))
  }
  await user.click(screen.getByRole('button', { name: 'Submit Mock Exam' }))
  await screen.findByRole('region', { name: 'Mock Exam result' })
  return order
}

test('the result breaks the Points down by Domain', async () => {
  const { user } = renderApp({ library: choices() })
  await openMockExam(user)
  await takeMockExam(user, { wrong: ['Gadget one'] })

  const breakdown = screen.getByRole('table', { name: 'By Domain' })
  expect(within(breakdown).getByRole('row', { name: /Widgets/ })).toHaveTextContent('2 of 2100%')
  expect(within(breakdown).getByRole('row', { name: /Gadgets/ })).toHaveTextContent('1 of 250%')
})

/** Every Question in the review, in order, opened. */
async function openReview(user: User) {
  const items = [...(await screen.findByRole('list', { name: 'Questions' })).children] as HTMLElement[]
  for (const item of items) {
    await user.click(within(item).getByText(/^\d+\. /))
    await within(item).findByRole('region', { name: 'Feedback' })
  }
  return items
}

test('every Question can be reviewed in the order asked, with the given answer, the correct answer and the explanation', async () => {
  const { user } = renderApp({ library: choices() })
  await openMockExam(user)
  const order = await takeMockExam(user, { wrong: ['Gadget one'] })

  const items = await openReview(user)
  expect(items).toHaveLength(4)
  for (const [index, item] of items.entries()) {
    const name = order[index]!
    const [right, wrong] = within(within(item).getByRole('list', { name: 'Options' })).getAllByRole('listitem')
    expect(within(item).getByText(`${index + 1}. ${name}?`)).toBeVisible()
    expect(within(item).getByText(`Why ${name} is so.`)).toBeVisible()
    expect(right).toHaveTextContent('Correct answer')
    if (name === 'Gadget one') {
      expect(wrong).toHaveTextContent('Your answer')
      expect(item).toHaveTextContent('0 of 1 Point')
    } else {
      expect(right).toHaveTextContent('Your answer')
      expect(item).toHaveTextContent('1 of 1 Point')
    }
  }
})

test('the learner can Report a Question from the review', async () => {
  const { user } = renderApp({ library: choices() })
  await openMockExam(user)
  const order = await takeMockExam(user)
  const item = (await openReview(user))[2]!

  await user.click(within(item).getByRole('button', { name: 'Report Question' }))
  await user.type(within(item).getByRole('textbox', { name: 'Note' }), 'Two options are right')
  await user.click(within(item).getByRole('button', { name: 'Save Report' }))
  await within(item).findByText('Report saved. Thank you.')

  await user.click(screen.getByRole('link', { name: 'Certifications' }))
  await user.click(await screen.findByRole('link', { name: 'Reports' }))
  const [report, ...others] = within(await screen.findByRole('list', { name: 'Reports' })).getAllByRole('listitem')
  expect(report).toHaveTextContent(`${order[2]}?`)
  expect(report).toHaveTextContent('Two options are right')
  expect(others).toHaveLength(0)
})

test('the review keeps the order asked and the final answers after skipping, changing an answer and resuming', async () => {
  const goTo = (user: User, number: number) =>
    user.click(screen.getByRole('button', { name: new RegExp(`^Question ${number},`) }))
  const submit = async (user: User, option: string) => {
    await user.click(screen.getByRole('radio', { name: option }))
    await user.click(screen.getByRole('button', { name: 'Submit answer' }))
  }
  const first = renderApp({ library: choices() })
  await openMockExam(first.user)
  await first.user.click(await screen.findByRole('button', { name: 'Start Mock Exam' }))
  await goTo(first.user, 4)
  await submit(first.user, 'Right')
  await goTo(first.user, 1)
  await submit(first.user, 'Right')
  first.unmount()

  const { user } = renderApp({ library: choices() })
  await user.click(await screen.findByRole('button', { name: 'Resume' }))
  await goTo(user, 1)
  await submit(user, 'Wrong')
  await goTo(user, 3)
  await submit(user, 'Right')
  await submit(user, 'Right')
  await user.click(await screen.findByRole('button', { name: 'Submit Mock Exam' }))

  expect(await screen.findByRole('region', { name: 'Mock Exam result' })).toHaveTextContent('2 of 4 Points')
  const [one, two, three, four] = await openReview(user)
  expect(within(one!).getByText('Wrong').parentElement).toHaveTextContent('Your answer')
  expect(within(two!).getAllByText('Not answered').length).toBeGreaterThan(0)
  for (const right of [three, four]) expect(within(right!).getByText('Right').parentElement).toHaveTextContent('Your answer')
})

describe('when time runs out', () => {
  afterEach(() => {
    vi.useRealTimers()
  })

  test('unanswered Questions of every Interaction Type show the correct answer, and no answer of the learner', async () => {
    const shared = { objective: '1.1', explanation: 'Because.' }
    const pairs = [{ target: 't1', option: 'o1' }]
    const library = libraryOf(
      [
        choice('Single'),
        {
          ...shared,
          id: 'multiple',
          type: 'multiple-answer-choice',
          prompt: 'Multiple?',
          choose: 1,
          options: [
            { id: 'a', text: 'Alpha' },
            { id: 'b', text: 'Beta', explanation: 'Not Beta.' },
          ],
          answer: ['a'],
        },
      ],
      [
        {
          ...shared,
          id: 'matching',
          type: 'matching',
          prompt: 'Matching?',
          options: [{ id: 'o1', text: 'Port 22' }],
          targets: [{ id: 't1', text: 'SSH' }],
          answer: pairs,
        },
        {
          ...shared,
          id: 'ordering',
          type: 'ordering',
          prompt: 'Ordering?',
          items: [
            { id: 'i2', text: 'Second' },
            { id: 'i1', text: 'First' },
          ],
          answer: ['i1', 'i2'],
        },
      ],
    )
    vi.useFakeTimers({ toFake: ['Date', 'setInterval', 'clearInterval'] })
    const { user } = renderApp({ library })
    await openMockExam(user)
    await user.click(await screen.findByRole('button', { name: 'Start Mock Exam' }))
    act(() => vi.advanceTimersByTime(90 * 60_000))

    const items = await openReview(user)
    const item = (prompt: string) => items.find((each) => each.textContent!.includes(prompt))!
    for (const each of items) {
      expect(within(each).getAllByText('Not answered').length).toBeGreaterThan(0)
      expect(each).not.toHaveTextContent('Your answer')
      expect(each).not.toHaveTextContent('Incorrect')
    }
    expect(within(item('Single?')).getByText('Right').parentElement).toHaveTextContent('Correct answer')
    expect(within(item('Multiple?')).getByText('Alpha').parentElement).toHaveTextContent('Correct answer')
    expect(item('Matching?')).toHaveTextContent('Correct answer: Port 22')
    expect(item('Ordering?')).toHaveTextContent(/Correct answer: First.*Correct answer: Second/)
  })
})

describe('past results', () => {
  const pastResults = async () => within(await screen.findByRole('list', { name: 'Past results' })).getAllByRole('listitem')

  test('are kept for each Exam, newest first, after the app is reopened', async () => {
    const first = renderApp({ library: choices() })
    await openMockExam(first.user)
    await takeMockExam(first.user, { wrong: ['Gadget one', 'Gadget two'] })
    await first.user.click(screen.getByRole('link', { name: 'Done' }))
    await first.user.click(await screen.findByRole('link', { name: 'Mock Exam' }))
    await takeMockExam(first.user)
    first.unmount()

    const second = renderApp({ library: choices() })
    await openMockExam(second.user)
    const [newest, oldest, ...others] = await pastResults()
    expect(newest).toHaveTextContent('100%')
    expect(newest).toHaveTextContent('Estimated score: 900')
    expect(newest).toHaveTextContent('Pass')
    expect(oldest).toHaveTextContent('50%')
    expect(oldest).toHaveTextContent('Estimated score: 500')
    expect(oldest).toHaveTextContent('Fail')
    expect(others).toHaveLength(0)
    second.unmount()

    const third = renderApp({ library: choices() })
    await openMockExam(third.user, 'Other Subject')
    await screen.findByRole('button', { name: 'Start Mock Exam' })
    expect(await screen.findByText('You have not finished a Mock Exam for Other Subject yet.')).toBeInTheDocument()
  })

  test('open to the same result, breakdown and review', async () => {
    const first = renderApp({ library: choices() })
    await openMockExam(first.user)
    const order = await takeMockExam(first.user, { wrong: ['Gadget one'] })
    first.unmount()

    const { user } = renderApp({ library: choices() })
    await openMockExam(user)
    await user.click(within((await pastResults())[0]!).getByRole('link'))

    expect(await screen.findByRole('region', { name: 'Mock Exam result' })).toHaveTextContent('3 of 4 Points')
    expect(within(screen.getByRole('table', { name: 'By Domain' })).getByRole('row', { name: /Gadgets/ })).toHaveTextContent('1 of 2')
    const items = await openReview(user)
    expect(items.map((item) => item.querySelector('summary')!.textContent)).toEqual(
      order.map((name, index) => expect.stringContaining(`${index + 1}. ${name}?`)),
    )
    expect(within(items[order.indexOf('Gadget one')]!).getByText('Wrong').parentElement).toHaveTextContent('Your answer')
  })

  test('say so when a Question was corrected later and the answer would now score differently', async () => {
    const first = renderApp({ library: choices() })
    await openMockExam(first.user)
    await takeMockExam(first.user, { wrong: ['Gadget one'] })
    first.unmount()

    const corrected: Question = { ...(choice('Gadget one') as Extract<Question, { type: 'single-answer-choice' }>), answer: 'wrong' }
    const { user } = renderApp({
      library: libraryOf([choice('Widget one'), choice('Widget two')], [corrected, choice('Gadget two')]),
    })
    await openMockExam(user)
    await user.click(within((await pastResults())[0]!).getByRole('link'))
    expect(await screen.findByRole('region', { name: 'Mock Exam result' })).toHaveTextContent('3 of 4 Points')

    for (const item of await openReview(user)) {
      const note = within(item).queryByText(/This Question was corrected after this Mock Exam/)
      if (item.textContent!.includes('Gadget one')) expect(note).toBeInTheDocument()
      else expect(note).not.toBeInTheDocument()
    }
  })

  test('still open when a Question is now answered in another way, and keep its Points', async () => {
    const first = renderApp({ library: choices() })
    await openMockExam(first.user)
    await takeMockExam(first.user, { wrong: ['Gadget one'] })
    first.unmount()

    const asScenario: Question = {
      id: 'widget-one',
      objective: '1.1',
      type: 'performance-based',
      prompt: 'Widget one?',
      explanation: 'Why Widget one is so.',
      tasks: [{ id: 'pick', type: 'single-answer-choice', prompt: 'Pick one.', options: [{ id: 'right', text: 'Right' }], answer: 'right' }],
    }
    const asOrder: Question = {
      id: 'gadget-one',
      objective: '1.1',
      type: 'ordering',
      prompt: 'Gadget one?',
      explanation: 'Why Gadget one is so.',
      items: [{ id: 'b', text: 'Second' }, { id: 'a', text: 'First' }],
      answer: ['a', 'b'],
    }
    const { user } = renderApp({
      library: libraryOf([asScenario, choice('Widget two')], [asOrder, choice('Gadget two')]),
    })
    await openMockExam(user)
    await user.click(within((await pastResults())[0]!).getByRole('link'))
    expect(await screen.findByRole('region', { name: 'Mock Exam result' })).toHaveTextContent('3 of 4 Points')

    const items = await openReview(user)
    const scenario = items.find((item) => item.textContent!.includes('Widget one'))!
    expect(within(scenario).getByText(/your answer cannot be shown/)).toBeInTheDocument()
    expect(within(within(scenario).getByRole('region', { name: 'Feedback' })).getByText('Correct')).toBeInTheDocument()
    const order = items.find((item) => item.textContent!.includes('Gadget one'))!
    expect(within(order).getByText(/your answer cannot be shown/)).toBeInTheDocument()
    expect(order).toHaveTextContent('Correct answer: First')
    expect(order).not.toHaveTextContent('Your answer:')
  })

  test('keep their Points when a Question has left the Question Bank', async () => {
    const first = renderApp({ library: choices() })
    await openMockExam(first.user)
    await takeMockExam(first.user, { wrong: ['Gadget one'] })
    first.unmount()

    const { user } = renderApp({
      library: libraryOf([choice('Widget one'), choice('Widget two')], [choice('Gadget one'), choice('Gadget three')]),
    })
    await openMockExam(user)
    await user.click(within((await pastResults())[0]!).getByRole('link'))

    expect(await screen.findByRole('region', { name: 'Mock Exam result' })).toHaveTextContent('3 of 4 Points')
    expect(within(screen.getByRole('table', { name: 'By Domain' })).getByRole('row', { name: /Gadgets/ })).toHaveTextContent('1 of 2')
    expect(screen.getByText(/This Question is no longer in the Question Bank/)).toBeInTheDocument()
  })
})
