import { createContext, use, useEffect, useEffectEvent, useState } from 'react'
import type { Attempt, LearnerStore, MockExamRecord, Report } from './learnerStore'

export const LearnerStoreContext = createContext<LearnerStore | null>(null)

export function useLearnerStore(): LearnerStore {
  const store = use(LearnerStoreContext)
  if (!store) throw new Error('useLearnerStore must be used inside <App>')
  return store
}

/** What `read` gives from the store, read when the screen opens. Undefined until read. */
function useStored<T>(read: (store: LearnerStore) => Promise<T>, name: string): T | undefined {
  const store = useLearnerStore()
  const [stored, setStored] = useState<T>()
  const readStore = useEffectEvent(read)

  useEffect(() => {
    let current = true
    readStore(store).then(
      (value) => {
        if (current) setStored(value)
      },
      (error: unknown) => console.error(`Could not read ${name}`, error),
    )
    return () => {
      current = false
    }
  }, [store, name])

  return stored
}

/** Every Attempt recorded, oldest first, read when the screen opens. Undefined until read. */
export function useAttempts(): Attempt[] | undefined {
  return useStored((store) => store.attempts(), 'Attempts')
}

/** Every Report made, oldest first, read when the screen opens. Undefined until read. */
export function useReports(): Report[] | undefined {
  return useStored((store) => store.reports(), 'Reports')
}

/** Every finished Mock Exam, oldest first, read when the screen opens. Undefined until read. */
export function useMockExams(): MockExamRecord[] | undefined {
  return useStored((store) => store.mockExams(), 'Mock Exam results')
}
