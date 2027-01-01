import { screen } from '@testing-library/react'
import { expect, test } from 'vitest'
import { openLearnerStore } from '@/storage/learnerStore'
import { renderApp } from './renderApp'

/** Opens the saved data as a newer version of the app would, in another tab. */
function upgradeInAnotherTab() {
  return new Promise<string>((resolve, reject) => {
    const opening = indexedDB.open('study-tool', 99)
    opening.onsuccess = () => {
      opening.result.close()
      resolve('upgraded')
    }
    opening.onblocked = () => resolve('blocked')
    opening.onerror = () => reject(opening.error)
  })
}

test('an app left open in another tab does not stop a newer version from upgrading the saved data', async () => {
  const store = openLearnerStore()
  await store.attempts()

  expect(await upgradeInAnotherTab()).toBe('upgraded')

  // The older app can no longer save, and says so instead of waiting for ever.
  await expect(store.recordReport({ questionId: 'q-1', note: 'Unclear' })).rejects.toThrow()
})

test('the learner is told at once that this tab can no longer save, so no answers are lost', async () => {
  const { settled } = renderApp()
  await settled()
  expect(screen.queryByRole('alert')).not.toBeInTheDocument()

  await upgradeInAnotherTab()
  expect(await screen.findByRole('alert')).toHaveTextContent('this one can no longer save your answers')
  expect(screen.getByRole('button', { name: 'Reload' })).toBeInTheDocument()
})
