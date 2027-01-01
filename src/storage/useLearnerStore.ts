import { createContext, use, useEffect, useEffectEvent, useState } from 'react'
import type {
  Attempt,
  LearnerStore,
  MockExamRecord,
  Report,
  UnfinishedMockExam,
  UnfinishedPractice,
} from './learnerStore'

export const LearnerStoreContext = createContext<LearnerStore | null>(null)

export function useLearnerStore(): LearnerStore {
  const store = use(LearnerStoreContext)
  if (!store) throw new Error('useLearnerStore must be used inside <App>')
  return store
}

/** Learner data on its way from the store. */
export interface Stored<T> {
  /** `failed` when the device could not give the data, so it will never arrive. */
  status: 'reading' | 'read' | 'failed'
  /** Missing until read. */
  value?: T
}

/** What `read` gives from the store, read when the screen opens. */
function useStored<T>(read: (store: LearnerStore) => Promise<T>, name: string): Stored<T> {
  const store = useLearnerStore()
  const [stored, setStored] = useState<Stored<T>>({ status: 'reading' })
  const readStore = useEffectEvent(read)

  useEffect(() => {
    let current = true
    readStore(store).then(
      (value) => {
        if (current) setStored({ status: 'read', value })
      },
      (error: unknown) => {
        console.error(`Could not read ${name}`, error)
        if (current) setStored({ status: 'failed' })
      },
    )
    return () => {
      current = false
    }
  }, [store, name])

  return stored
}

/** Every Attempt recorded, oldest first, read when the screen opens. */
export function useAttempts(): Stored<Attempt[]> {
  return useStored((store) => store.attempts(), 'Attempts')
}

/** Every Report made, oldest first, read when the screen opens. */
export function useReports(): Stored<Report[]> {
  return useStored((store) => store.reports(), 'Reports')
}

/** Every finished Mock Exam, oldest first, read when the screen opens. */
export function useMockExams(): Stored<MockExamRecord[]> {
  return useStored((store) => store.mockExams(), 'Mock Exam results')
}

/** The Practice session the learner has not finished or discarded, as it was saved, if any, read when the screen opens. */
export function useSavedPractice(): Stored<UnfinishedPractice | undefined> {
  return useStored((store) => store.unfinishedPractice(), 'the unfinished Practice session')
}

/** The Mock Exam the learner has not submitted or discarded, as it was saved, if any, read when the screen opens. */
export function useSavedMockExam(): Stored<UnfinishedMockExam | undefined> {
  return useStored((store) => store.unfinishedMockExam(), 'the unfinished Mock Exam')
}
