import { screen, within } from '@testing-library/react'
import { expect, test } from 'vitest'
import { renderApp } from './renderApp'

async function openDomain(user: ReturnType<typeof renderApp>['user'], domain: RegExp) {
  await user.click(await screen.findByRole('link', { name: /Example Certification/ }))
  await user.click(await screen.findByRole('link', { name: /Example Exam One/ }))
  await user.click(await screen.findByRole('link', { name: domain }))
}

/** Practises every Question of Objective 1.1, choosing each answer in turn, then finishes and goes back. */
async function practise1_1(user: ReturnType<typeof renderApp>['user'], answers: [string, string]) {
  await user.click(await screen.findByRole('link', { name: 'Practise 1.1' }))
  for (const [index, answer] of answers.entries()) {
    await user.click(await screen.findByRole('radio', { name: answer }))
    await user.click(screen.getByRole('button', { name: 'Submit answer' }))
    const last = index === answers.length - 1
    await user.click(await screen.findByRole('button', { name: last ? 'Finish Practice' : 'Next Question' }))
  }
  await user.click(await screen.findByRole('link', { name: 'Done' }))
}

const RIGHT: [string, string] = ['It widgets', 'The sprocket']
const ONE_RIGHT_ONE_WRONG: [string, string] = ['It widgets', 'The flange']
const WRONG: [string, string] = ['Nothing at all', 'The flange']

function objectiveRow(number: string) {
  const rows = within(screen.getByRole('list', { name: 'Objectives' })).getAllByRole('listitem')
  return rows.find((row) => within(row).queryByText(number))!
}

test('Mastery and Coverage of an Objective show after Practice and persist when the app is reopened', async () => {
  const first = renderApp()
  await openDomain(first.user, /Widgets/)
  const before = objectiveRow('1.1')
  expect(await within(before).findByText('Coverage 0%')).toBeInTheDocument()
  expect(within(before).getByText('No Attempts yet')).toBeInTheDocument()

  await practise1_1(first.user, ONE_RIGHT_ONE_WRONG)

  expect(await within(objectiveRow('1.1')).findByText('Mastery 50%')).toBeInTheDocument()
  expect(within(objectiveRow('1.1')).getByText('Coverage 100%')).toBeInTheDocument()

  first.unmount()
  const second = renderApp()
  await openDomain(second.user, /Widgets/)
  expect(await within(objectiveRow('1.1')).findByText('Mastery 50%')).toBeInTheDocument()
  expect(within(objectiveRow('1.1')).getByText('Coverage 100%')).toBeInTheDocument()
})

test('Mastery counts only the 10 most recent Attempts on the Objective', async () => {
  const { user } = renderApp()
  await openDomain(user, /Widgets/)

  // 2 wrong Attempts, then 10 right ones: the wrong ones fall out of Mastery.
  await practise1_1(user, WRONG)
  expect(await within(objectiveRow('1.1')).findByText('Mastery 0%')).toBeInTheDocument()
  for (let session = 0; session < 4; session++) await practise1_1(user, RIGHT)
  expect(await within(objectiveRow('1.1')).findByText('Mastery 80%')).toBeInTheDocument()
  await practise1_1(user, RIGHT)
  expect(await within(objectiveRow('1.1')).findByText('Mastery 100%')).toBeInTheDocument()
})

test('Mastery and Coverage roll up to each Domain and the Exam', async () => {
  const { user } = renderApp()
  await openDomain(user, /Widgets/)
  await practise1_1(user, ONE_RIGHT_ONE_WRONG)

  // The Domain's own figures, on its screen: 1 of 2 Points; 2 of its 3 Questions attempted
  const widgetsHeader = await screen.findByRole('region', { name: 'Domain progress' })
  expect(await within(widgetsHeader).findByText('Mastery 50%')).toBeInTheDocument()
  expect(within(widgetsHeader).getByText('Coverage 67%')).toBeInTheDocument()

  await user.click(screen.getByRole('link', { name: 'Example Exam One' }))
  const examProgress = await screen.findByRole('region', { name: 'Exam progress' })
  // 1 of 2 Points; 2 of the Exam's 4 Questions attempted
  expect(await within(examProgress).findByText('Mastery 50%')).toBeInTheDocument()
  expect(within(examProgress).getByText('Coverage 50%')).toBeInTheDocument()
  const widgets = screen.getByRole('link', { name: /Widgets/ })
  expect(within(widgets).getByText('Mastery 50%')).toBeInTheDocument()
  expect(within(widgets).getByText('Coverage 67%')).toBeInTheDocument()
  const gadgets = screen.getByRole('link', { name: /Gadgets/ })
  expect(within(gadgets).getByText('No Attempts yet')).toBeInTheDocument()
  expect(within(gadgets).getByText('Coverage 0%')).toBeInTheDocument()

  await user.click(gadgets)
  await user.click(await screen.findByRole('link', { name: 'Practise 2.1' }))
  await user.click(await screen.findByRole('radio', { name: 'A gadget' }))
  await user.click(screen.getByRole('button', { name: 'Submit answer' }))
  await user.click(await screen.findByRole('button', { name: 'Finish Practice' }))
  await user.click(await screen.findByRole('link', { name: 'Done' }))
  await user.click(screen.getByRole('link', { name: 'Example Exam One' }))

  // Points pool across Objectives: 2 of 3, not the average of 50% and 100%; 3 of 4 Questions attempted
  const examAfter = await screen.findByRole('region', { name: 'Exam progress' })
  expect(await within(examAfter).findByText('Mastery 67%')).toBeInTheDocument()
  expect(within(examAfter).getByText('Coverage 75%')).toBeInTheDocument()
  expect(within(screen.getByRole('link', { name: /Gadgets/ })).getByText('Mastery 100%')).toBeInTheDocument()
})
