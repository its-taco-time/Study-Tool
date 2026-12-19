import { screen, within } from '@testing-library/react'
import { expect, test } from 'vitest'
import { renderApp } from './renderApp'

type User = ReturnType<typeof renderApp>['user']

async function startPracticeOnExamTwoObjective1_1() {
  const { user } = renderApp()
  await user.click(await screen.findByRole('link', { name: /Example Certification/ }))
  await user.click(await screen.findByRole('link', { name: /Example Exam Two/ }))
  await user.click(await screen.findByRole('link', { name: /Widget parts/ }))
  await user.click(await screen.findByRole('link', { name: 'Practise 1.1' }))
  expect(await screen.findByText('Match each widget part to its job.')).toBeInTheDocument()
  return { user }
}

function target(name: string) {
  return screen.getByRole('group', { name })
}

/** Places an option on a target the way a keyboard or touch user can: pick the option, then pick the target. */
async function place(user: User, option: string, targetName: string) {
  await user.click(screen.getByRole('button', { name: option }))
  await user.click(screen.getByRole('button', { name: `Place ${option} on ${targetName}` }))
}

/**
 * The simulated DOM has no layout, so this gives the Options and each target a row
 * of their own on the "screen", 200 by 50 pixels, one below the other.
 */
function layOut() {
  const zones = [screen.getByRole('group', { name: 'Options' }), ...within(screen.getByRole('list', { name: 'Targets' })).getAllByRole('group')]
  return new Map(
    zones.map((zone, row) => {
      const rect = { x: 0, y: row * 60, left: 0, top: row * 60, right: 200, bottom: row * 60 + 50, width: 200, height: 50 }
      zone.getBoundingClientRect = () => ({ ...rect, toJSON: () => rect })
      return [zone, rect]
    }),
  )
}

/** Drags an option onto a target with the mouse. */
async function drag(user: User, option: string, targetName: string) {
  const drop = layOut().get(target(targetName))!

  await user.pointer([
    { keys: '[MouseLeft>]', target: screen.getByRole('button', { name: option }), coords: { clientX: 10, clientY: 10 } },
    { coords: { clientX: 50, clientY: 30 } },
    { coords: { clientX: 100, clientY: drop.top + 25 } },
    { keys: '[/MouseLeft]' },
  ])
  // A learner takes a moment after a drop before their next click.
  await new Promise((resolve) => setTimeout(resolve, 100))
}

test('learner matches every pair by picking options and targets, and earns one Point per pair', async () => {
  const { user } = await startPracticeOnExamTwoObjective1_1()

  await place(user, 'Sprocket', 'Turns the widget')
  await place(user, 'Flange', 'Holds the widget together')
  await place(user, 'Grommet', 'Seals the widget')
  await user.click(screen.getByRole('button', { name: 'Submit answer' }))

  const feedback = screen.getByRole('region', { name: 'Feedback' })
  expect(within(feedback).getByText('Correct')).toBeInTheDocument()
  expect(within(feedback).getByText('3 of 3 Points')).toBeInTheDocument()
  expect(
    within(feedback).getByText(
      'The sprocket turns the widget, the flange holds it together and the grommet seals it. A doohickey is not a widget part.',
    ),
  ).toBeInTheDocument()
  expect(within(feedback).getByText('Objective 1.1: Match widget parts to their jobs')).toBeInTheDocument()
})

test('learner drags options onto targets with the mouse, gets one pair wrong and sees the right match', async () => {
  const { user } = await startPracticeOnExamTwoObjective1_1()

  await drag(user, 'Sprocket', 'Turns the widget')
  expect(within(target('Turns the widget')).getByRole('button', { name: 'Sprocket' })).toBeInTheDocument()
  await drag(user, 'Doohickey', 'Holds the widget together')
  await drag(user, 'Grommet', 'Seals the widget')
  await user.click(screen.getByRole('button', { name: 'Submit answer' }))

  const feedback = screen.getByRole('region', { name: 'Feedback' })
  expect(within(feedback).getByText('Incorrect')).toBeInTheDocument()
  expect(within(feedback).getByText('2 of 3 Points')).toBeInTheDocument()
  const [turns, holds, seals] = within(feedback).getAllByRole('listitem')
  expect(within(turns!).getByText('Turns the widget')).toBeInTheDocument()
  expect(within(turns!).getByText('Sprocket')).toBeInTheDocument()
  expect(within(turns!).getByText('Correct match')).toBeInTheDocument()
  expect(within(holds!).getByText('Holds the widget together')).toBeInTheDocument()
  expect(within(holds!).getByText('Your answer: Doohickey')).toBeInTheDocument()
  expect(within(holds!).getByText('Correct answer: Flange')).toBeInTheDocument()
  expect(within(seals!).getByText('Correct match')).toBeInTheDocument()
})

test('learner places options with the keyboard alone', async () => {
  const { user } = await startPracticeOnExamTwoObjective1_1()

  for (const [option, targetName] of [
    ['Sprocket', 'Turns the widget'],
    ['Flange', 'Holds the widget together'],
    ['Grommet', 'Seals the widget'],
  ] as const) {
    screen.getByRole('button', { name: option }).focus()
    await user.keyboard('{Enter}')
    screen.getByRole('button', { name: `Place ${option} on ${targetName}` }).focus()
    await user.keyboard('{Enter}')
  }
  screen.getByRole('button', { name: 'Submit answer' }).focus()
  await user.keyboard('{Enter}')

  const feedback = screen.getByRole('region', { name: 'Feedback' })
  expect(within(feedback).getByText('3 of 3 Points')).toBeInTheDocument()
})

test('learner cannot submit until every target has an option, and can move or take back placed options', async () => {
  const { user } = await startPracticeOnExamTwoObjective1_1()
  const submit = screen.getByRole('button', { name: 'Submit answer' })

  expect(submit).toBeDisabled()
  await place(user, 'Sprocket', 'Turns the widget')
  await place(user, 'Flange', 'Holds the widget together')
  expect(submit).toBeDisabled()

  // Placing on a filled target puts the option already there back with the others.
  await place(user, 'Grommet', 'Holds the widget together')
  expect(within(target('Holds the widget together')).getByRole('button', { name: 'Grommet' })).toBeInTheDocument()
  expect(within(screen.getByRole('group', { name: 'Options' })).getByRole('button', { name: 'Flange' })).toBeInTheDocument()

  // A placed option can be moved to another target.
  await place(user, 'Grommet', 'Seals the widget')
  expect(within(target('Holds the widget together')).queryByRole('button', { name: 'Grommet' })).not.toBeInTheDocument()
  await place(user, 'Flange', 'Holds the widget together')
  expect(submit).toBeEnabled()

  // And taken off again.
  await user.click(screen.getByRole('button', { name: 'Remove Grommet from Seals the widget' }))
  expect(within(screen.getByRole('group', { name: 'Options' })).getByRole('button', { name: 'Grommet' })).toBeInTheDocument()
  expect(submit).toBeDisabled()

  await user.click(submit)
  expect(screen.queryByRole('region', { name: 'Feedback' })).not.toBeInTheDocument()
})

test('a matching Attempt counts towards Mastery by its Points', async () => {
  const { user } = await startPracticeOnExamTwoObjective1_1()

  await place(user, 'Sprocket', 'Turns the widget')
  await place(user, 'Doohickey', 'Holds the widget together')
  await place(user, 'Flange', 'Seals the widget')
  await user.click(screen.getByRole('button', { name: 'Submit answer' }))
  expect(within(screen.getByRole('region', { name: 'Feedback' })).getByText('1 of 3 Points')).toBeInTheDocument()
  await user.click(screen.getByRole('button', { name: 'Finish Practice' }))
  await user.click(await screen.findByRole('link', { name: 'Done' }))

  const objectives = await screen.findByRole('list', { name: 'Objectives' })
  expect(await within(objectives).findByText('Mastery 33%')).toBeInTheDocument()
  expect(within(objectives).getByText('Coverage 100%')).toBeInTheDocument()
})
