import { createContext, use, useEffect, useState } from 'react'
import type { Attempt, LearnerStore, Report } from './learnerStore'

export const LearnerStoreContext = createContext<LearnerStore | null>(null)

export function useLearnerStore(): LearnerStore {
  const store = use(LearnerStoreContext)
  if (!store) throw new Error('useLearnerStore must be used inside <App>')
  return store
}

/** Every Attempt recorded, oldest first, read when the screen opens. Undefined until read. */
export function useAttempts(): Attempt[] | undefined {
  const store = useLearnerStore()
  const [attempts, setAttempts] = useState<Attempt[]>()

  useEffect(() => {
    let current = true
    store.attempts().then(
      (all) => current && setAttempts(all),
      (error: unknown) => console.error('Could not read Attempts', error),
    )
    return () => {
      current = false
    }
  }, [store])

  return attempts
}

/** Every Report made, oldest first, read when the screen opens. Undefined until read. */
export function useReports(): Report[] | undefined {
  const store = useLearnerStore()
  const [reports, setReports] = useState<Report[]>()

  useEffect(() => {
    let current = true
    store.reports().then(
      (all) => current && setReports(all),
      (error: unknown) => console.error('Could not read Reports', error),
    )
    return () => {
      current = false
    }
  }, [store])

  return reports
}
