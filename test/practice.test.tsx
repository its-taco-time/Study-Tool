import { screen, within } from '@testing-library/react'
import { expect, test } from 'vitest'
import { renderApp } from './renderApp'

async function startPracticeOnObjective1_1() {
  const { user } = renderApp()
  await user.click(await screen.findByRole('link', { name: /Example Certification/ }))
  await user.click(await screen.findByRole('link', { name: /Example Exam One/ }))
  await user.click(await screen.findByRole('link', { name: /Widgets/ }))
  await user.click(await screen.findByRole('link', { name: 'Practise 1.1' }))
  return { user }
}

test('learner answers a single-answer choice Question correctly', async () => {
  const { user } = await startPracticeOnObjective1_1()

  expect(await screen.findByText('What does a widget do?')).toBeInTheDocument()
  await user.click(screen.getByRole('radio', { name: 'It widgets' }))
  await user.click(screen.getByRole('button', { name: 'Submit answer' }))

  const feedback = screen.getByRole('region', { name: 'Feedback' })
  expect(within(feedback).getByText('Correct')).toBeInTheDocument()
  expect(within(feedback).getByText('1 of 1 Point')).toBeInTheDocument()
  expect(within(feedback).getByText("A widget's one job is to widget.")).toBeInTheDocument()
  expect(within(feedback).getByText('Gadgeting is what gadgets do.')).toBeInTheDocument()
  expect(within(feedback).getByText('Every widget does something.')).toBeInTheDocument()
  expect(within(feedback).getByText('Objective 1.1: Explain how widgets work')).toBeInTheDocument()
})

test('learner answers a single-answer choice Question incorrectly, then moves to the next Question', async () => {
  const { user } = await startPracticeOnObjective1_1()

  await user.click(await screen.findByRole('radio', { name: 'Nothing at all' }))
  await user.click(screen.getByRole('button', { name: 'Submit answer' }))

  const feedback = screen.getByRole('region', { name: 'Feedback' })
  expect(within(feedback).getByText('Incorrect')).toBeInTheDocument()
  expect(within(feedback).getByText('0 of 1 Point')).toBeInTheDocument()
  expect(within(feedback).getByText("A widget's one job is to widget.")).toBeInTheDocument()
  const [correctOption, otherWrongOption, chosenOption] = within(feedback).getAllByRole('listitem')
  expect(within(correctOption!).getByText('It widgets')).toBeInTheDocument()
  expect(within(correctOption!).getByText('Correct answer')).toBeInTheDocument()
  expect(within(correctOption!).queryByText('Your answer')).not.toBeInTheDocument()
  expect(within(otherWrongOption!).getByText('Gadgeting is what gadgets do.')).toBeInTheDocument()
  expect(within(chosenOption!).getByText('Nothing at all')).toBeInTheDocument()
  expect(within(chosenOption!).getByText('Your answer')).toBeInTheDocument()
  expect(within(chosenOption!).getByText('Every widget does something.')).toBeInTheDocument()
  expect(within(feedback).getByText('Objective 1.1: Explain how widgets work')).toBeInTheDocument()

  await user.click(within(feedback).getByRole('button', { name: 'Next Question' }))
  expect(await screen.findByText('Which part turns a widget?')).toBeInTheDocument()
  expect(screen.queryByRole('region', { name: 'Feedback' })).not.toBeInTheDocument()
  expect(screen.getByRole('radio', { name: 'The sprocket' })).not.toBeChecked()
})
