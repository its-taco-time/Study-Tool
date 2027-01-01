import { screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { openLearnerStore } from '@/storage/learnerStore'
import { answer, follow } from './learner'
import { libraryWith, rightOrWrong } from './libraries'
import { renderApp } from './renderApp'

beforeEach(() => {
  // The failed saves are also logged, which is expected here.
  vi.spyOn(console, 'error').mockImplementation(() => {})
})
afterEach(() => {
  vi.restoreAllMocks()
})

/** From now on the device has no room for a new record. */
function fillDevice() {
  return vi.spyOn(IDBObjectStore.prototype, 'add').mockImplementation(() => {
    throw new DOMException('The device is full', 'QuotaExceededError')
  })
}

const library = () =>
  libraryWith({ certification: 'Full Certification', exam: 'Full Subject', domain: 'Devices' }, [
    rightOrWrong('q-1', 'First?'),
    rightOrWrong('q-2', 'Second?'),
  ])

test('the learner is told when an answer in Practice could not be saved, until one is saved again', async () => {
  const { user, unmount } = renderApp({ library: library() })
  await follow(user, 'Full Certification', 'Full Subject', 'Practise the whole Exam')
  await screen.findByText('First?')
  const device = fillDevice()
  await answer(user, 'Right')
  expect(await screen.findByRole('alert')).toHaveTextContent('Your last answer could not be saved on this device')

  device.mockRestore()
  await user.click(screen.getByRole('button', { name: 'Next Question' }))
  await answer(user, 'Right')
  await waitFor(() => expect(screen.queryByRole('alert')).not.toBeInTheDocument())
  unmount()
  expect((await openLearnerStore().attempts()).map((attempt) => attempt.questionId)).toEqual(['q-2'])
})

test('the learner is told when a Mock Exam could not be saved, and still sees the result', async () => {
  const { user } = renderApp({ library: library() })
  await follow(user, 'Full Certification', 'Full Subject', 'Mock Exam')
  await user.click(await screen.findByRole('button', { name: 'Start Mock Exam' }))
  await answer(user, 'Right')
  await answer(user, 'Right')
  fillDevice()
  await user.click(screen.getByRole('button', { name: 'Submit Mock Exam' }))

  expect(await screen.findByRole('region', { name: 'Mock Exam result' })).toHaveTextContent('2 of 2 Points')
  expect(await screen.findByRole('alert')).toHaveTextContent('This Mock Exam could not be saved on this device')
})
