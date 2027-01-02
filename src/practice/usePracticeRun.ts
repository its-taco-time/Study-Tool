import { useState } from 'react'
import { scoreAnswer } from '@/interactions'
import type { UnfinishedPractice } from '@/storage/learnerStore'
import { useLearnerStore } from '@/storage/useLearnerStore'
import type { PracticeSession } from './practiceSession'

/** What the saved session records about its scope, so it can be resumed. */
export type SavedScope = Pick<UnfinishedPractice, 'certificationId' | 'examCode' | 'scope'>

/** A Practice session being worked through: where the learner is, and what is saved as they answer. */
export function usePracticeRun(
  /** Gives the session to start or go on with. It is called once, so the session keeps its ID and the order of its Questions. */
  start: () => PracticeSession,
  savedScope: SavedScope,
) {
  const [session] = useState(start)
  const { sessionId, items } = session
  const [position, setPosition] = useState(session.position)
  /** The learner's answer to the current Question, once submitted. */
  const [answer, setAnswer] = useState(session.answer)
  const [results, setResults] = useState(session.results)
  const [ended, setEnded] = useState(false)
  const store = useLearnerStore()
  const [saveFailed, setSaveFailed] = useState(false)
  const item = items[position]

  /** Saves where the learner is, so the session can be resumed if the app is closed. */
  function savePlace(place: Pick<UnfinishedPractice, 'position' | 'answer'>) {
    store
      .savePractice({ sessionId, ...savedScope, questionIds: items.map((each) => each.question.id), ...place })
      .catch((error: unknown) => console.error('Could not save the Practice session', error))
  }

  /** Records the answer to the Question on screen. */
  function submit(value: unknown) {
    const { question } = item!
    setAnswer({ value })
    savePlace({ position, answer: { value } })
    const points = scoreAnswer(question, value)
    setResults([...results, { item: item!, ...points }])
    store.recordAttempt({ questionId: question.id, answer: value, ...points, sessionId }).then(
      () => setSaveFailed(false),
      (error: unknown) => {
        console.error('Could not record the Attempt', error)
        setSaveFailed(true)
      },
    )
  }

  function goToNext() {
    setPosition(position + 1)
    setAnswer(undefined)
    savePlace({ position: position + 1 })
  }

  function end() {
    setEnded(true)
    store.endPractice(sessionId).catch((error: unknown) => console.error('Could not end the Practice session', error))
  }

  return {
    /** Missing if the session has no Question to ask. */
    item,
    position,
    total: items.length,
    answer,
    results,
    ended,
    /** The last answer could not be recorded. */
    saveFailed,
    submit,
    /** Goes to the next Question. Missing on the last one. */
    next: position + 1 < items.length ? goToNext : undefined,
    end,
  }
}
