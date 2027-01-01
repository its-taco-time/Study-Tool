import { useEffect, useState } from 'react'
import { findExam } from '@/content/library'
import { useExamQuestions } from '@/content/useExamQuestions'
import { useLibrary } from '@/content/useLibrary'
import type { UnfinishedMockExam } from '@/storage/learnerStore'
import { useLearnerStore } from '@/storage/useLearnerStore'
import { type ResumableMockExam, resumableMockExam } from './mockExam'

/** The Mock Exam the learner can resume, if any, read when the screen opens. */
export function useUnfinishedMockExam(): {
  /** True until the unfinished Mock Exam has been read. */
  loading: boolean
  unfinished?: ResumableMockExam
  /** True if there is one, but its Exam's Questions could not be loaded. */
  failed: boolean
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

  const outline = saved && findExam(library, saved.certificationId, saved.examCode).exam
  const questions = useExamQuestions(outline ? [outline] : [])

  return {
    loading: loading || questions === 'loading',
    failed: questions === 'failed',
    unfinished: saved && resumableMockExam(library, saved),
    discard() {
      if (!saved) return
      // The offer stays until the Mock Exam is really gone, so a quick reload cannot bring it back.
      store.discardMockExam(saved.sessionId).then(
        () => setSaved(undefined),
        (error: unknown) => console.error('Could not discard the Mock Exam', error),
      )
    },
  }
}
