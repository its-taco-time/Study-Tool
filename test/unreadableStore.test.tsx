import { screen, within } from '@testing-library/react'
import { beforeEach, expect, test, vi } from 'vitest'
import { renderApp } from './renderApp'

beforeEach(async () => {
  // The failed reads are also logged, which is expected here.
  vi.spyOn(console, 'error').mockImplementation(() => {})
  // A newer version of the app has used the saved data, so this one cannot open it.
  await new Promise<void>((resolve, reject) => {
    const opening = indexedDB.open('study-tool', 99)
    opening.onsuccess = () => {
      opening.result.close()
      resolve()
    }
    opening.onerror = () => reject(opening.error)
  })
  return () => vi.restoreAllMocks()
})

test('the learner is told that saved data cannot be read, and can still practise', async () => {
  const { user } = renderApp()
  await user.click(await screen.findByRole('link', { name: /Example Certification/ }))
  await user.click(await screen.findByRole('link', { name: /Example Exam One/ }))
  await user.click(await screen.findByRole('link', { name: 'Practise the whole Exam' }))

  expect(await screen.findByRole('alert')).toHaveTextContent('Your saved data could not be read on this device.')
  expect(screen.queryByText('Loading…')).not.toBeInTheDocument()

  await user.click(screen.getByRole('radio', { name: 'It widgets' }))
  await user.click(screen.getByRole('button', { name: 'Submit answer' }))
  const feedback = await screen.findByRole('region', { name: 'Feedback' })
  expect(within(feedback).getByText('Correct')).toBeInTheDocument()
  await user.click(within(feedback).getByRole('button', { name: 'Next Question' }))
  expect(await screen.findByText('Question 2 of 4')).toBeInTheDocument()
  await user.click(screen.getByRole('button', { name: 'End Practice' }))
  expect(await screen.findByText('1 Question answered')).toBeInTheDocument()
})

test('the Reports screen says that saved data cannot be read, not that there are no Reports', async () => {
  const { user } = renderApp()
  await user.click(await screen.findByRole('link', { name: 'Reports' }))

  expect(await screen.findByRole('alert')).toHaveTextContent('Your saved data could not be read on this device.')
  expect(screen.queryByText('You have not Reported any Questions.')).not.toBeInTheDocument()
})
