import { expect, test } from 'vitest'
import { openLearnerStore } from '@/storage/learnerStore'

test('an app left open in another tab does not stop a newer version from upgrading the saved data', async () => {
  const store = openLearnerStore()
  await store.attempts()

  const upgraded = await new Promise<string>((resolve, reject) => {
    const opening = indexedDB.open('study-tool', 99)
    opening.onsuccess = () => {
      opening.result.close()
      resolve('upgraded')
    }
    opening.onblocked = () => resolve('blocked')
    opening.onerror = () => reject(opening.error)
  })
  expect(upgraded).toBe('upgraded')

  // The older app can no longer save, and says so instead of waiting for ever.
  await expect(store.recordReport({ questionId: 'q-1', note: 'Unclear' })).rejects.toThrow()
})
