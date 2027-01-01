import { useEffect, useState } from 'react'
import { useLocation } from 'react-router'
import type { ExamOutline } from './library'
import { useLibrary } from './useLibrary'

/**
 * Loads the Questions of the Exams given, and says how far that is. A load that failed
 * is tried again once the learner goes somewhere else.
 */
export function useExamQuestions(outlines: ExamOutline[]): 'loading' | 'ready' | 'failed' {
  const library = useLibrary()
  const { key } = useLocation()
  /** Names these Exams at this place in the app. */
  const loadKey = [key, ...outlines.map((outline) => outline.code)].join('|')
  const [, setLoaded] = useState('')
  const [failed, setFailed] = useState('')
  const isReady = outlines.every((outline) => library.loadedExam(outline))

  useEffect(() => {
    if (isReady) return
    let current = true
    // Waits for every Exam, so that the ones that did load are drawn even if another failed.
    void Promise.allSettled(outlines.map((outline) => library.loadExam(outline))).then((results) => {
      const failure = results.find((result) => result.status === 'rejected')
      if (failure) console.error('Could not load the Questions', failure.reason)
      if (!current) return
      if (failure) setFailed(loadKey)
      else setLoaded(loadKey)
    })
    return () => {
      current = false
    }
    // The Exams are named by `loadKey`, as the list of them is new on each draw.
    // oxlint-disable-next-line react-hooks/exhaustive-deps
  }, [library, loadKey, isReady])

  if (isReady) return 'ready'
  return failed === loadKey ? 'failed' : 'loading'
}
