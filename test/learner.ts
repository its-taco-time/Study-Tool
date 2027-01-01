import { screen } from '@testing-library/react'
import type { User } from './renderApp'

/** Steps that a learner takes in many tests. */

/** Follows links one after another, each named by part of its text, such as `'Example Exam One', 'Mock Exam'`. */
export async function follow(user: User, ...links: string[]) {
  for (const link of links) {
    await user.click(await screen.findByRole('link', { name: (name) => name.includes(link) }))
  }
}

/** Submits the answer on screen. */
export async function submit(user: User) {
  await user.click(screen.getByRole('button', { name: 'Submit answer' }))
}

/** Chooses one option of the Question on screen, once it is there, and submits it. */
export async function answer(user: User, option: string) {
  await user.click(await screen.findByRole('radio', { name: option }))
  await submit(user)
}

/** The feedback on the Question on screen, once it is there. */
export function findFeedback() {
  return screen.findByRole('region', { name: 'Feedback' })
}
