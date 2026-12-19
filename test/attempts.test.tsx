import { screen } from '@testing-library/react'
import { afterEach, expect, test, vi } from 'vitest'
import { openLearnerStore } from '@/storage/learnerStore'
import { renderApp } from './renderApp'

async function practiseFirstQuestionOf1_1(user: ReturnType<typeof renderApp>['user'], answer: string) {
  await user.click(await screen.findByRole('link', { name: /Example Certification/ }))
  await user.click(await screen.findByRole('link', { name: /Example Exam One/ }))
  await user.click(await screen.findByRole('link', { name: /Widgets/ }))
  await user.click(await screen.findByRole('link', { name: 'Practise 1.1' }))
  await user.click(await screen.findByRole('radio', { name: answer }))
  await user.click(screen.getByRole('button', { name: 'Submit answer' }))
  await screen.findByRole('region', { name: 'Feedback' })
}

afterEach(() => {
  vi.unstubAllGlobals()
})

test('every answer is recorded as an Attempt, with IDs for its session and device', async () => {
  const startedAt = new Date().toISOString()

  const first = renderApp()
  await practiseFirstQuestionOf1_1(first.user, 'It widgets')
  await first.user.click(screen.getByRole('button', { name: 'Next Question' }))
  await first.user.click(await screen.findByRole('radio', { name: 'The flange' }))
  await first.user.click(screen.getByRole('button', { name: 'Submit answer' }))
  await screen.findByRole('region', { name: 'Feedback' })
  first.unmount()

  // A second Practice session, after the app is reopened
  const second = renderApp()
  await practiseFirstQuestionOf1_1(second.user, 'Nothing at all')
  second.unmount()

  const attempts = await openLearnerStore().attempts()
  expect(attempts).toEqual([
    expect.objectContaining({ questionId: 'exm-100-1.1-001', answer: 'a', pointsEarned: 1, pointsAvailable: 1 }),
    expect.objectContaining({ questionId: 'exm-100-1.1-002', answer: 'a', pointsEarned: 0, pointsAvailable: 1 }),
    expect.objectContaining({ questionId: 'exm-100-1.1-001', answer: 'c', pointsEarned: 0, pointsAvailable: 1 }),
  ])
  const [one, two, three] = attempts as [(typeof attempts)[0], (typeof attempts)[0], (typeof attempts)[0]]

  expect(new Set(attempts.map((attempt) => attempt.id)).size).toBe(3)
  for (const attempt of attempts) {
    expect(attempt.id).toMatch(/^[0-9a-f-]{36}$/)
    expect(attempt.answeredAt >= startedAt).toBe(true)
  }
  expect(one.answeredAt < two.answeredAt && two.answeredAt < three.answeredAt).toBe(true)

  expect(one.sessionId).toBe(two.sessionId)
  expect(three.sessionId).not.toBe(one.sessionId)
  expect(one.deviceId).toMatch(/^[0-9a-f-]{36}$/)
  expect(two.deviceId).toBe(one.deviceId)
  expect(three.deviceId).toBe(one.deviceId)
})

test('the app asks the browser to keep its storage once the learner has answered', async () => {
  const persist = vi.fn(async () => true)
  vi.stubGlobal('navigator', Object.assign(Object.create(navigator), {
    storage: { persist, persisted: async () => false },
  }))

  const { user } = renderApp()
  await practiseFirstQuestionOf1_1(user, 'It widgets')

  await vi.waitFor(() => expect(persist).toHaveBeenCalled())
})
