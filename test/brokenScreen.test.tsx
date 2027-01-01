import { screen } from '@testing-library/react'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import type { Question } from '@/content/questions'
import { follow } from './learner'
import { renderApp, testLibrary } from './renderApp'

beforeEach(() => {
  // React logs each error, which is expected here.
  vi.spyOn(console, 'error').mockImplementation(() => {})
})
afterEach(() => {
  vi.restoreAllMocks()
})

/** Test content in which the first Question of Exam One cannot be drawn, as no Interaction Type can show it. */
function brokenLibrary() {
  const library = testLibrary()
  const [first] = library.certifications[0]!.exams[0]!.domains[0]!.objectives[0]!.questions
  Object.assign(first as Question, { type: 'mind-reading' })
  return library
}

test('an error on one screen shows a message and a way home, and the rest of the app still works', async () => {
  const { user } = renderApp({ library: brokenLibrary() })
  await follow(user, 'Example Certification', 'Example Exam One', 'Practise the whole Exam')

  expect(await screen.findByRole('heading', { name: 'Something went wrong' })).toBeInTheDocument()
  await user.click(screen.getByRole('link', { name: 'Go to Certifications' }))
  expect(await screen.findByRole('heading', { name: 'Certifications' })).toBeInTheDocument()
  await user.click(screen.getByRole('link', { name: /Example Certification/ }))
  expect(await screen.findByRole('heading', { name: 'Example Certification' })).toBeInTheDocument()
})

test('a broken screen gives way to another address typed by hand', async () => {
  window.location.hash = '#/example-certification/EXM-100/practice'
  // As in a browser, an address typed by hand brings no router state with it.
  window.history.replaceState(null, '')
  renderApp({ library: brokenLibrary(), reload: true })
  expect(await screen.findByRole('heading', { name: 'Something went wrong' })).toBeInTheDocument()

  window.location.hash = '#/example-certification'
  expect(await screen.findByRole('heading', { name: 'Example Certification' })).toBeInTheDocument()
})
