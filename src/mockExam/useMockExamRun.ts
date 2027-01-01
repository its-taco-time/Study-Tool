import { useEffect, useEffectEvent, useRef, useState } from 'react'
import type { Question } from '@/content/questions'
import { answersWith, type MockExamAnswer, type MockExamProgress } from './mockExam'
import { newStopwatch } from './stopwatch'

/** How often the time used is saved, in milliseconds, in case the app is killed without warning. */
const SAVE_EVERY = 10_000

export interface MockExamRunOptions {
  questions: Question[]
  progressAtStart: MockExamProgress
  /** In milliseconds. */
  timeLimit: number
  /** Called whenever there is progress to save, until the Mock Exam finishes. */
  onProgress: (progress: MockExamProgress) => void
  onFinish: (answers: MockExamAnswer[], timedOut: boolean) => void
}

/** A Mock Exam being taken: the clock, where the learner is, and what they have answered and marked. */
export function useMockExamRun({ questions, progressAtStart, timeLimit, onProgress, onFinish }: MockExamRunOptions) {
  const [progress, setProgress] = useState<Omit<MockExamProgress, 'timeUsed'>>(progressAtStart)
  const { position, answers, marked } = progress
  const [reviewing, setReviewing] = useState(false)
  const [timeUsed, setTimeUsed] = useState(progressAtStart.timeUsed)
  const [stopwatch] = useState(() => newStopwatch(progressAtStart.timeUsed))
  const over = useRef(false)
  const timeUsedAtLastSave = useRef(progressAtStart.timeUsed)

  const answerTo = (question: Question) => answers.find((given) => given.question.id === question.id)
  const isAnswered = (question: Question) => answerTo(question)?.complete ?? false
  const isMarked = (question: Question) => marked.includes(question.id)

  function save(latest: Omit<MockExamProgress, 'timeUsed'>) {
    // Closing this screen saves too, which must not bring back a Mock Exam that is over.
    if (over.current) return
    timeUsedAtLastSave.current = stopwatch.used()
    onProgress({ ...latest, timeUsed: timeUsedAtLastSave.current })
  }

  /** Every change is saved at once, so that it survives the app being closed. */
  function change(changes: Partial<Omit<MockExamProgress, 'timeUsed'>>) {
    const latest = { ...progress, ...changes }
    setProgress(latest)
    save(latest)
  }

  function finish(timedOut: boolean) {
    over.current = true
    onFinish(
      answers.filter((given) => given.complete),
      timedOut,
    )
  }

  const saveNow = useEffectEvent(() => save(progress))
  const tick = useEffectEvent(() => {
    const used = stopwatch.used()
    if (used >= timeLimit) return finish(true)
    setTimeUsed(used)
    if (used - timeUsedAtLastSave.current >= SAVE_EVERY) save(progress)
  })

  // The clock runs only while the app is in the foreground and this screen is open.
  useEffect(() => {
    const pause = () => {
      stopwatch.stop()
      saveNow()
    }
    const followVisibility = () => (document.visibilityState === 'visible' ? stopwatch.start() : pause())
    followVisibility()
    saveNow()
    document.addEventListener('visibilitychange', followVisibility)
    const ticking = setInterval(() => tick(), 1000)
    return () => {
      document.removeEventListener('visibilitychange', followVisibility)
      clearInterval(ticking)
      pause()
    }
  }, [stopwatch])

  /** Ticks can come late, so the learner can act after time ran out. */
  function finishIfTimeRanOut() {
    const ranOut = stopwatch.used() >= timeLimit
    if (ranOut) finish(true)
    return ranOut
  }

  function keep(question: Question, answer: unknown, complete: boolean) {
    if (!finishIfTimeRanOut()) change({ answers: answersWith(answers, question, answer, complete) })
  }

  function submitAnswer(question: Question, answer: unknown) {
    if (finishIfTimeRanOut()) return
    const isLast = position + 1 === questions.length
    change({
      // Every change is kept as it is made. Only an answer the learner never changed, such as an order that was right from the start, is new here.
      answers: isAnswered(question) ? answers : answersWith(answers, question, answer, true),
      position: isLast ? position : position + 1,
    })
    if (isLast) setReviewing(true)
  }

  function submit() {
    if (!finishIfTimeRanOut()) finish(false)
  }

  function toggleMark(question: Question) {
    change({ marked: isMarked(question) ? marked.filter((id) => id !== question.id) : [...marked, question.id] })
  }

  function goTo(next: number) {
    change({ position: next })
    setReviewing(false)
  }

  return {
    position,
    reviewing,
    timeLeft: timeLimit - timeUsed,
    answerTo,
    isAnswered,
    isMarked,
    keep,
    submitAnswer,
    toggleMark,
    goTo,
    review: () => setReviewing(true),
    submit,
  }
}
