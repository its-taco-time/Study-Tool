import { useEffect, useState } from 'react'
import { useLibrary } from '@/content/useLibrary'
import type { UnfinishedMockExam } from '@/storage/learnerStore'
import { useLearnerStore } from '@/storage/useLearnerStore'
import { type ResumableMockExam, resumableMockExam } from './mockExam'

/** The Mock Exam the learner can resume, if any, read when the screen opens. */
export function useUnfinishedMockExam(): {
  /** True until the unfinished Mock Exam has been read. */
  loading: boolean
  unfinished?: ResumableMockExam
  /** Throws the unfinished Mock Exam away. */
  discard: () => void
} {
  const store = useLearnerStore()
  const library = useLibrary()
  const [loading, setLoading] = useState(true)
  const [saved, setSaved] = useState<UnfinishedMockExam>()

  useEffect(() => {
    let current = true
    store
      .unfinishedMockExam()
      .then(
        (mockExam) => current && setSaved(mockExam),
        (error: unknown) => console.error('Could not read the unfinished Mock Exam', error),
      )
      .finally(() => current && setLoading(false))
    return () => {
      current = false
    }
  }, [store])

  return {
    loading,
    unfinished: saved && resumableMockExam(library, saved),
    discard() {
      if (!saved) return
      setSaved(undefined)
      store
        .discardMockExam(saved.sessionId)
        .catch((error: unknown) => console.error('Could not discard the Mock Exam', error))
    },
  }
}
