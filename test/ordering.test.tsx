import { act, fireEvent, screen, within } from '@testing-library/react'
import { expect, test } from 'vitest'
import { renderApp } from './renderApp'

type User = ReturnType<typeof renderApp>['user']

/** The items start in this order: Tighten, Test, Unpack, Align. The correct order is Unpack, Align, Tighten, Test. */
async function startPracticeOnExamTwoObjective1_2() {
  const { user } = renderApp()
  await user.click(await screen.findByRole('link', { name: /Example Certification/ }))
  await user.click(await screen.findByRole('link', { name: /Example Exam Two/ }))
  await user.click(await screen.findByRole('link', { name: /Widget parts/ }))
  await user.click(await screen.findByRole('link', { name: 'Practise 1.2' }))
  expect(await screen.findByText('Put the steps for fitting a widget in order.')).toBeInTheDocument()
  return { user }
}

function rows() {
  return within(screen.getByRole('list', { name: 'Items' })).getAllByRole('listitem')
}

/** Expects the items to be on screen in this order. */
function expectOrder(...items: string[]) {
  expect(rows()).toHaveLength(items.length)
  rows().forEach((row, position) => expect(within(row).getByText(items[position]!)).toBeInTheDocument())
}

async function move(user: User, item: string, direction: 'up' | 'down') {
  await user.click(screen.getByRole('button', { name: `Move ${item} ${direction}` }))
}

test('learner puts every item in its correct position and earns one Point per item', async () => {
  const { user } = await startPracticeOnExamTwoObjective1_2()

  expectOrder('Tighten the flange', 'Test the widget', 'Unpack the widget', 'Align the sprocket')
  await move(user, 'Unpack the widget', 'up')
  await move(user, 'Unpack the widget', 'up')
  await move(user, 'Test the widget', 'down')
  await move(user, 'Tighten the flange', 'down')
  expectOrder('Unpack the widget', 'Align the sprocket', 'Tighten the flange', 'Test the widget')
  await user.click(screen.getByRole('button', { name: 'Submit answer' }))

  const feedback = screen.getByRole('region', { name: 'Feedback' })
  expect(within(feedback).getByText('Correct')).toBeInTheDocument()
  expect(within(feedback).getByText('4 of 4 Points')).toBeInTheDocument()
  expect(
    within(feedback).getByText(
      'Unpack the widget first, align the sprocket before you tighten the flange, and test the widget last.',
    ),
  ).toBeInTheDocument()
  expect(within(feedback).getByText('Objective 1.2: Fit widgets in the right order')).toBeInTheDocument()
})

test('an item scores only in its exact position, and the learner sees the right item for each wrong position', async () => {
  const { user } = await startPracticeOnExamTwoObjective1_2()

  await move(user, 'Unpack the widget', 'up')
  await move(user, 'Unpack the widget', 'up')
  expectOrder('Unpack the widget', 'Tighten the flange', 'Test the widget', 'Align the sprocket')
  await user.click(screen.getByRole('button', { name: 'Submit answer' }))

  const feedback = screen.getByRole('region', { name: 'Feedback' })
  expect(within(feedback).getByText('Incorrect')).toBeInTheDocument()
  expect(within(feedback).getByText('1 of 4 Points')).toBeInTheDocument()
  const [first, second, third, fourth] = within(within(feedback).getByRole('list', { name: 'Order' })).getAllByRole('listitem')
  expect(within(first!).getByText('Unpack the widget')).toBeInTheDocument()
  expect(within(first!).getByText('Correct position')).toBeInTheDocument()
  expect(within(second!).getByText('Your answer: Tighten the flange')).toBeInTheDocument()
  expect(within(second!).getByText('Correct answer: Align the sprocket')).toBeInTheDocument()
  expect(within(third!).getByText('Your answer: Test the widget')).toBeInTheDocument()
  expect(within(third!).getByText('Correct answer: Tighten the flange')).toBeInTheDocument()
  expect(within(fourth!).getByText('Your answer: Align the sprocket')).toBeInTheDocument()
  expect(within(fourth!).getByText('Correct answer: Test the widget')).toBeInTheDocument()
})

test('learner reorders items with the keyboard alone, and hears where each item went', async () => {
  const { user } = await startPracticeOnExamTwoObjective1_2()

  screen.getByRole('button', { name: 'Move Unpack the widget up' }).focus()
  await user.keyboard('{Enter}')
  expect(screen.getByText('Unpack the widget moved to position 2 of 4.')).toBeInTheDocument()
  // Focus stays with the item, so the learner can keep moving it, even at the end of the list.
  await user.keyboard('{Enter}')
  await user.keyboard('{Enter}')
  expect(screen.getByRole('button', { name: 'Move Unpack the widget up' })).toHaveFocus()
  expect(screen.getByText('Unpack the widget moved to position 1 of 4.')).toBeInTheDocument()
  expectOrder('Unpack the widget', 'Tighten the flange', 'Test the widget', 'Align the sprocket')

  screen.getByRole('button', { name: 'Move Align the sprocket up' }).focus()
  await user.keyboard('{Enter}')
  await user.keyboard(' ')
  screen.getByRole('button', { name: 'Submit answer' }).focus()
  await user.keyboard('{Enter}')

  expect(within(screen.getByRole('region', { name: 'Feedback' })).getByText('4 of 4 Points')).toBeInTheDocument()
})

/**
 * The simulated DOM has no layout, so this gives each item a row of its own on
 * the "screen", 200 by 50 pixels, one below the other.
 */
function layOut() {
  rows().forEach((row, position) => {
    const top = position * 60
    const rect = { x: 0, y: top, left: 0, top, right: 200, bottom: top + 50, width: 200, height: 50 }
    row.getBoundingClientRect = () => ({ ...rect, toJSON: () => rect })
  })
}

const pause = (milliseconds: number) => new Promise((resolve) => setTimeout(resolve, milliseconds))

/** The middle of the row at a position, counted from 0. */
const middleOf = (position: number) => ({ clientX: 50, clientY: position * 60 + 25 })

/** Drags an item to a position, counted from 0, with the mouse. */
async function drag(user: User, item: string, to: number) {
  layOut()
  const from = rows().findIndex((row) => within(row).queryByText(item))
  const start = middleOf(from)
  await user.pointer([
    { keys: '[MouseLeft>]', target: screen.getByText(item), coords: start },
    { coords: { ...start, clientY: start.clientY + 10 } },
    { coords: middleOf(to) },
    { keys: '[/MouseLeft]' },
  ])
  // A learner takes a moment after a drop before their next move.
  await pause(100)
}

test('learner drags items into order with the mouse', async () => {
  const { user } = await startPracticeOnExamTwoObjective1_2()

  await drag(user, 'Unpack the widget', 0)
  expectOrder('Unpack the widget', 'Tighten the flange', 'Test the widget', 'Align the sprocket')
  await drag(user, 'Test the widget', 3)
  expectOrder('Unpack the widget', 'Tighten the flange', 'Align the sprocket', 'Test the widget')
  await drag(user, 'Align the sprocket', 1)
  await user.click(screen.getByRole('button', { name: 'Submit answer' }))

  expect(within(screen.getByRole('region', { name: 'Feedback' })).getByText('4 of 4 Points')).toBeInTheDocument()
})

test('learner drags an item by touch with a press and hold', async () => {
  const { user } = await startPracticeOnExamTwoObjective1_2()
  layOut()
  const item = screen.getByText('Unpack the widget')

  fireEvent.touchStart(item, { touches: [middleOf(2)] })
  await act(() => pause(250))
  fireEvent.touchMove(item, { touches: [middleOf(1)] })
  await act(() => pause(50))
  fireEvent.touchMove(item, { touches: [middleOf(0)] })
  await act(() => pause(50))
  fireEvent.touchEnd(item, { touches: [], changedTouches: [middleOf(0)] })
  await act(() => pause(100))

  expectOrder('Unpack the widget', 'Tighten the flange', 'Test the widget', 'Align the sprocket')
  await user.click(screen.getByRole('button', { name: 'Submit answer' }))
  expect(within(screen.getByRole('region', { name: 'Feedback' })).getByText('1 of 4 Points')).toBeInTheDocument()
})

test('an ordering Attempt counts towards Mastery by its Points', async () => {
  const { user } = await startPracticeOnExamTwoObjective1_2()

  await move(user, 'Unpack the widget', 'up')
  await move(user, 'Unpack the widget', 'up')
  await user.click(screen.getByRole('button', { name: 'Submit answer' }))
  await user.click(screen.getByRole('button', { name: 'Finish Practice' }))
  await user.click(await screen.findByRole('link', { name: 'Done' }))

  const objectives = await screen.findByRole('list', { name: 'Objectives' })
  expect(await within(objectives).findByText('Mastery 25%')).toBeInTheDocument()
})
