import { useState } from 'react'
import { findExam } from '@/content/library'
import { useExamQuestions } from '@/content/useExamQuestions'
import { useLibrary } from '@/content/useLibrary'
import { useLearnerStore, useSavedMockExam } from '@/storage/useLearnerStore'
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
  const { status, value } = useSavedMockExam()
  const [discarded, setDiscarded] = useState(false)
  const saved = discarded ? undefined : value

  const outline = saved && findExam(library, saved.certificationId, saved.examCode).exam
  const questions = useExamQuestions(outline ? [outline] : [])

  return {
    loading: status === 'reading' || questions === 'loading',
    failed: questions === 'failed',
    unfinished: saved && resumableMockExam(library, saved),
    discard() {
      if (!saved) return
      // The offer stays until the Mock Exam is really gone, so a quick reload cannot bring it back.
      store.discardMockExam(saved.sessionId).then(
        () => setDiscarded(true),
        (error: unknown) => console.error('Could not discard the Mock Exam', error),
      )
    },
  }
}
