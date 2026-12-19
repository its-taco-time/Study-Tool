import { screen, within } from '@testing-library/react'
import { expect, test } from 'vitest'
import { renderApp } from './renderApp'

type User = ReturnType<typeof renderApp>['user']

async function openExam(user: User) {
  await user.click(await screen.findByRole('link', { name: /Example Certification/ }))
  await user.click(await screen.findByRole('link', { name: /Example Exam One/ }))
  await screen.findByRole('heading', { name: 'Example Exam One' })
}

/** The prompt of the Question on screen, after checking its place in the session. */
async function currentQuestion(number: number, total: number) {
  await screen.findByText(`Question ${number} of ${total}`)
  return screen.getByText(`Question ${number} of ${total}`).nextElementSibling!.textContent
}

/** Answers the Question on screen with the first option, then goes to the next one. */
async function answerAndGoOn(user: User) {
  const [first] = screen.queryAllByRole('radio')
  if (first) {
    await user.click(first)
  } else {
    const [a, b] = screen.getAllByRole('checkbox')
    await user.click(a!)
    await user.click(b!)
  }
  await user.click(screen.getByRole('button', { name: 'Submit answer' }))
  const feedback = await screen.findByRole('region', { name: 'Feedback' })
  const next = within(feedback).queryByRole('button', { name: 'Next Question' })
  await user.click(next ?? within(feedback).getByRole('button', { name: 'Finish Practice' }))
}

const WIDGET = 'What does a widget do?'
const TURN = 'Which part turns a widget?'
const TOOLS = 'Which tools are needed to install a widget?'
const GIZMO = 'Which is bigger, a gadget or a gizmo?'

test('learner practises a whole Exam: every Question from every Domain, in Question Bank order', async () => {
  const { user } = renderApp()
  await openExam(user)

  await user.click(screen.getByRole('link', { name: 'Practise the whole Exam' }))

  expect(await screen.findByRole('heading', { name: 'Practice: Example Exam One' })).toBeInTheDocument()
  const seen = []
  for (let number = 1; number <= 4; number++) {
    seen.push(await currentQuestion(number, 4))
    await answerAndGoOn(user)
  }
  expect(seen).toEqual([WIDGET, TURN, TOOLS, GIZMO])
})

test('learner practises one or more chosen Domains', async () => {
  const { user } = renderApp()
  await openExam(user)

  await user.click(screen.getByRole('checkbox', { name: '2.0 Gadgets' }))
  await user.click(screen.getByRole('button', { name: 'Practise chosen' }))

  expect(await screen.findByRole('heading', { name: 'Practice: 2.0 Gadgets' })).toBeInTheDocument()
  expect(await currentQuestion(1, 1)).toBe(GIZMO)

  // A Domain can also be practised from its own screen
  await user.click(screen.getByRole('link', { name: 'Example Exam One' }))
  await user.click(await screen.findByRole('link', { name: /Widgets/ }))
  await user.click(await screen.findByRole('link', { name: 'Practise this Domain' }))
  const seen = []
  for (let number = 1; number <= 3; number++) {
    seen.push(await currentQuestion(number, 3))
    await answerAndGoOn(user)
  }
  expect(seen).toEqual([WIDGET, TURN, TOOLS])
})

test('learner practises several chosen Objectives from different Domains', async () => {
  const { user } = renderApp()
  await openExam(user)

  await user.click(screen.getByRole('checkbox', { name: '1.2 Given a scenario, install a widget' }))
  await user.click(screen.getByRole('checkbox', { name: '2.1 Compare and contrast gadgets' }))
  await user.click(screen.getByRole('button', { name: 'Practise chosen' }))

  expect(await screen.findByRole('heading', { name: 'Practice: 1.2, 2.1' })).toBeInTheDocument()
  const seen = []
  for (let number = 1; number <= 2; number++) {
    seen.push(await currentQuestion(number, 2))
    await answerAndGoOn(user)
  }
  expect(seen).toEqual([TOOLS, GIZMO])
})

test('Questions never attempted come before attempted ones, even after the app is reopened', async () => {
  const first = renderApp()
  await openExam(first.user)
  // Attempt the first Question of the Exam, then stop.
  await first.user.click(screen.getByRole('link', { name: 'Practise the whole Exam' }))
  expect(await currentQuestion(1, 4)).toBe(WIDGET)
  await answerAndGoOn(first.user)
  await first.user.click(screen.getByRole('button', { name: 'End Practice' }))
  first.unmount()

  const second = renderApp()
  await openExam(second.user)
  await second.user.click(screen.getByRole('link', { name: 'Practise the whole Exam' }))
  const seen = []
  for (let number = 1; number <= 4; number++) {
    seen.push(await currentQuestion(number, 4))
    await answerAndGoOn(second.user)
  }
  expect(seen).toEqual([TURN, TOOLS, GIZMO, WIDGET])
})

test('learner ends Practice at any time and sees Points earned, Questions answered and a breakdown by Objective', async () => {
  const { user } = renderApp()
  await openExam(user)
  await user.click(screen.getByRole('link', { name: 'Practise the whole Exam' }))

  // 1.1: one right, one wrong
  await user.click(await screen.findByRole('radio', { name: 'It widgets' }))
  await user.click(screen.getByRole('button', { name: 'Submit answer' }))
  await user.click(await screen.findByRole('button', { name: 'Next Question' }))
  await user.click(await screen.findByRole('radio', { name: 'The flange' }))
  await user.click(screen.getByRole('button', { name: 'Submit answer' }))
  await user.click(await screen.findByRole('button', { name: 'Next Question' }))
  // 1.2: one of two correct picks
  await user.click(await screen.findByRole('checkbox', { name: 'A spanner' }))
  await user.click(screen.getByRole('checkbox', { name: 'A hammer' }))
  await user.click(screen.getByRole('button', { name: 'Submit answer' }))
  await user.click(await screen.findByRole('button', { name: 'Next Question' }))
  // 2.1 is on screen but not answered, so it does not count
  await screen.findByText(GIZMO)
  await user.click(screen.getByRole('button', { name: 'End Practice' }))

  const summary = await screen.findByRole('region', { name: 'Practice summary' })
  expect(within(summary).getByText('2 of 4 Points earned')).toBeInTheDocument()
  expect(within(summary).getByText('3 Questions answered')).toBeInTheDocument()
  const rows = within(within(summary).getByRole('table', { name: 'By Objective' })).getAllByRole('row').slice(1)
  expect(rows.map((row) => within(row).getAllByRole('cell').map((cell) => cell.textContent))).toEqual([
    ['2', '1 of 2'],
    ['1', '1 of 2'],
  ])
  expect(within(rows[0]!).getByRole('rowheader')).toHaveTextContent('1.1 Explain how widgets work')
  expect(within(rows[1]!).getByRole('rowheader')).toHaveTextContent('1.2 Given a scenario, install a widget')

  // Done goes back to where Practice started
  await user.click(within(summary).getByRole('link', { name: 'Done' }))
  expect(await screen.findByRole('heading', { name: 'Example Exam One' })).toBeInTheDocument()
})

test('learner ends Practice before answering anything', async () => {
  const { user } = renderApp()
  await openExam(user)
  await user.click(screen.getByRole('link', { name: 'Practise the whole Exam' }))
  await screen.findByText(WIDGET)
  await user.click(screen.getByRole('button', { name: 'End Practice' }))

  const summary = await screen.findByRole('region', { name: 'Practice summary' })
  expect(within(summary).getByText('0 of 0 Points earned')).toBeInTheDocument()
  expect(within(summary).getByText('0 Questions answered')).toBeInTheDocument()
  expect(within(summary).queryByRole('table')).not.toBeInTheDocument()
})
