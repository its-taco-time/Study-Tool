import { screen, within } from '@testing-library/react'
import { expect, test } from 'vitest'
import { renderApp } from './renderApp'

async function startPracticeOnObjective1_2() {
  const { user } = renderApp()
  await user.click(await screen.findByRole('link', { name: /Example Certification/ }))
  await user.click(await screen.findByRole('link', { name: /Example Exam One/ }))
  await user.click(await screen.findByRole('link', { name: /Widgets/ }))
  await user.click(await screen.findByRole('link', { name: 'Practise 1.2' }))
  expect(await screen.findByText('Which tools are needed to install a widget?')).toBeInTheDocument()
  return { user }
}

test('learner picks every correct option of a "Choose 2" Question and earns both Points', async () => {
  const { user } = await startPracticeOnObjective1_2()

  expect(screen.getByText('Choose 2')).toBeInTheDocument()
  await user.click(screen.getByRole('checkbox', { name: 'A spanner' }))
  await user.click(screen.getByRole('checkbox', { name: 'A screwdriver' }))
  await user.click(screen.getByRole('button', { name: 'Submit answer' }))

  const feedback = screen.getByRole('region', { name: 'Feedback' })
  expect(within(feedback).getByText('Correct')).toBeInTheDocument()
  expect(within(feedback).getByText('2 of 2 Points')).toBeInTheDocument()
  expect(
    within(feedback).getByText('A widget is bolted on with a spanner and its cover is screwed down with a screwdriver.'),
  ).toBeInTheDocument()
  expect(within(feedback).getByText('Objective 1.2: Given a scenario, install a widget')).toBeInTheDocument()
})

test('learner picks one correct and one wrong option, earns one Point and sees why each wrong option is wrong', async () => {
  const { user } = await startPracticeOnObjective1_2()

  await user.click(screen.getByRole('checkbox', { name: 'A spanner' }))
  await user.click(screen.getByRole('checkbox', { name: 'A hammer' }))
  await user.click(screen.getByRole('button', { name: 'Submit answer' }))

  const feedback = screen.getByRole('region', { name: 'Feedback' })
  expect(within(feedback).getByText('Incorrect')).toBeInTheDocument()
  expect(within(feedback).getByText('1 of 2 Points')).toBeInTheDocument()
  const [spanner, hammer, screwdriver, saw] = within(feedback).getAllByRole('listitem')
  expect(within(spanner!).getByText('Correct answer')).toBeInTheDocument()
  expect(within(spanner!).getByText('Your answer')).toBeInTheDocument()
  expect(within(hammer!).queryByText('Correct answer')).not.toBeInTheDocument()
  expect(within(hammer!).getByText('Your answer')).toBeInTheDocument()
  expect(within(hammer!).getByText("Hammering dents the widget's casing.")).toBeInTheDocument()
  expect(within(screwdriver!).getByText('Correct answer')).toBeInTheDocument()
  expect(within(screwdriver!).queryByText('Your answer')).not.toBeInTheDocument()
  expect(within(saw!).queryByText('Your answer')).not.toBeInTheDocument()
  expect(within(saw!).getByText('Nothing needs cutting to fit a widget.')).toBeInTheDocument()
})

test('learner cannot submit a "Choose 2" Question with fewer or more than 2 options chosen', async () => {
  const { user } = await startPracticeOnObjective1_2()
  const submit = screen.getByRole('button', { name: 'Submit answer' })

  expect(submit).toBeDisabled()
  await user.click(screen.getByRole('checkbox', { name: 'A spanner' }))
  expect(submit).toBeDisabled()
  await user.click(screen.getByRole('checkbox', { name: 'A hammer' }))
  expect(submit).toBeEnabled()
  await user.click(screen.getByRole('checkbox', { name: 'A saw' }))
  expect(submit).toBeDisabled()

  await user.click(submit)
  expect(screen.queryByRole('region', { name: 'Feedback' })).not.toBeInTheDocument()
})

test('learner picks only wrong options and earns no Points', async () => {
  const { user } = await startPracticeOnObjective1_2()

  await user.click(screen.getByRole('checkbox', { name: 'A hammer' }))
  await user.click(screen.getByRole('checkbox', { name: 'A saw' }))
  await user.click(screen.getByRole('button', { name: 'Submit answer' }))

  const feedback = screen.getByRole('region', { name: 'Feedback' })
  expect(within(feedback).getByText('Incorrect')).toBeInTheDocument()
  expect(within(feedback).getByText('0 of 2 Points')).toBeInTheDocument()
})
