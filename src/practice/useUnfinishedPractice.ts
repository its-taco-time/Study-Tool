import { useState } from 'react'
import { findExam } from '@/content/library'
import { useExamQuestions } from '@/content/useExamQuestions'
import { useLibrary } from '@/content/useLibrary'
import { type Stored, useLearnerStore, useSavedPractice } from '@/storage/useLearnerStore'
import { type ResumablePractice, resumablePractice } from './practiceSession'

/** The Practice session the learner can resume, if any, read when the screen opens. */
export function useUnfinishedPractice(): {
  status: Stored<unknown>['status']
  unfinished?: ResumablePractice
  /** Saves the session again, in case a new one has replaced it since it was read. */
  restore: () => void
  /** Throws the unfinished session away. Its Attempts are kept. */
  discard: () => void
} {
  const store = useLearnerStore()
  const library = useLibrary()
  const { status, value: saved } = useSavedPractice()
  const [discarded, setDiscarded] = useState(false)
  const outline = saved && findExam(library, saved.certificationId, saved.examCode).exam
  const questions = useExamQuestions(outline ? [outline] : [])

  return {
    status: status === 'read' && questions !== 'ready' ? (questions === 'failed' ? 'failed' : 'reading') : status,
    unfinished: saved && !discarded ? resumablePractice(library, saved) : undefined,
    restore() {
      if (!saved) return
      store.savePractice(saved).catch((error: unknown) => console.error('Could not save the Practice session', error))
    },
    discard() {
      if (!saved) return
      setDiscarded(true)
      store
        .endPractice(saved.sessionId)
        .catch((error: unknown) => console.error('Could not discard the Practice session', error))
    },
  }
}
