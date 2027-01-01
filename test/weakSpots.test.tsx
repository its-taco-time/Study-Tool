import { screen, within } from '@testing-library/react'
import { expect, test } from 'vitest'
import type { Library } from '@/content/library'
import { answer, follow } from './learner'
import { libraryWith, rightOrWrong } from './libraries'
import { renderApp, type User } from './renderApp'

const NAMES = { certification: 'Subject', exam: 'Subject Exam', domain: 'Things' }

/** An Exam with Objectives 1.1 to 1.5, each with one Question. */
function fiveObjectives(): Library {
  const library = libraryWith(NAMES, [])
  library.certifications[0]!.exams[0]!.domains[0]!.objectives = [1, 2, 3, 4, 5].map((n) => ({
    number: `1.${n}`,
    text: `Explain thing ${n}`,
    questions: [rightOrWrong(`q${n}`, `Question about thing ${n}`)],
  }))
  return library
}

async function openExam(user: User) {
  await follow(user, 'Subject', 'Subject Exam')
  await screen.findByRole('heading', { name: 'Subject Exam' })
}

async function practise(user: User, number: string, option: 'Right' | 'Wrong') {
  await follow(user, 'Things', `Practise ${number}`)
  await answer(user, option)
  await user.click(await screen.findByRole('button', { name: 'Finish Practice' }))
  await user.click(await screen.findByRole('link', { name: 'Done' }))
  await user.click(await screen.findByRole('link', { name: 'Subject Exam' }))
}

test('one button practises the three lowest-Mastery Objectives', async () => {
  const { user } = renderApp({ library: fiveObjectives() })
  await openExam(user)
  await practise(user, '1.1', 'Right')
  await practise(user, '1.2', 'Wrong')
  await practise(user, '1.3', 'Wrong')
  await practise(user, '1.4', 'Wrong')
  await practise(user, '1.4', 'Right')

  const weakSpots = within(await screen.findByRole('list', { name: 'Weak spots' })).getAllByRole('listitem')
  expect(weakSpots.map((item) => item.textContent)).toEqual([
    '1.2 Explain thing 2: Mastery 0%',
    '1.3 Explain thing 3: Mastery 0%',
    '1.4 Explain thing 4: Mastery 50%',
  ])
  await user.click(screen.getByRole('link', { name: 'Practise weak spots' }))
  expect(await screen.findByRole('heading', { name: 'Practice: 1.2, 1.3, 1.4' })).toBeInTheDocument()
  expect(screen.getByText('Question 1 of 3')).toBeInTheDocument()
})

test('with every Objective at full Mastery there are no weak spots', async () => {
  const { user } = renderApp({ library: fiveObjectives() })
  await openExam(user)
  await practise(user, '1.1', 'Right')

  expect(await screen.findByText('No weak spots in the Objectives you have practised.')).toBeInTheDocument()
  expect(screen.queryByRole('link', { name: 'Practise weak spots' })).not.toBeInTheDocument()
})

test('an Objective the learner is doing well in is not a weak spot', async () => {
  const { user } = renderApp({ library: fiveObjectives() })
  await openExam(user)
  await practise(user, '1.1', 'Wrong')
  for (let time = 0; time < 4; time++) await practise(user, '1.1', 'Right')

  expect(await screen.findByText('No weak spots in the Objectives you have practised.')).toBeInTheDocument()
})
