import { screen } from '@testing-library/react'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import type { Question } from '@/content/questions'
import { renderApp, testLibrary } from './renderApp'

beforeEach(() => {
  // React logs each error, which is expected here.
  vi.spyOn(console, 'error').mockImplementation(() => {})
})
afterEach(() => {
  vi.restoreAllMocks()
})

test('an error on one screen shows a message and a way home, and the rest of the app still works', async () => {
  const library = testLibrary()
  const [first] = library.certifications[0]!.exams[0]!.domains[0]!.objectives[0]!.questions
  // No Interaction Type can show this Question, so drawing it fails.
  Object.assign(first as Question, { type: 'mind-reading' })
  const { user } = renderApp({ library })
  await user.click(await screen.findByRole('link', { name: /Example Certification/ }))
  await user.click(await screen.findByRole('link', { name: /Example Exam One/ }))
  await user.click(await screen.findByRole('link', { name: 'Practise the whole Exam' }))

  expect(await screen.findByRole('heading', { name: 'Something went wrong' })).toBeInTheDocument()
  await user.click(screen.getByRole('link', { name: 'Go to Certifications' }))
  expect(await screen.findByRole('heading', { name: 'Certifications' })).toBeInTheDocument()
  await user.click(screen.getByRole('link', { name: /Example Certification/ }))
  expect(await screen.findByRole('heading', { name: 'Example Certification' })).toBeInTheDocument()
})
