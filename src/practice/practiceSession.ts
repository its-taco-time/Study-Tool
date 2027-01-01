/**
 * A Practice session: its Questions in order, how far the learner is, and how an
 * unfinished one is matched to the Library's content when it is resumed.
 */

import { type Certification, type Exam, findExam, type Library, type Objective } from '@/content/library'
import { answerFits } from '@/interactions'
import { type Points, totalPoints } from '@/scoring/points'
import { type Attempt, newId, type UnfinishedPractice } from '@/storage/learnerStore'
import { itemsInScope, type PracticeItem, type PracticeScope, practiceItems } from './practiceScope'

/** One answered Question of the session. */
export interface PracticeResult extends Points {
  item: PracticeItem
}

/** A session, as it is when it is started or resumed. */
export interface PracticeSession {
  sessionId: string
  /** The Questions, in the order they are served. */
  items: PracticeItem[]
  /** The index of the Question the learner is on. */
  position: number
  /** The learner's answer to that Question, once submitted. */
  answer?: UnfinishedPractice['answer']
  results: PracticeResult[]
}

export function newPractice(exam: Exam, scope: PracticeScope, attempts: Attempt[]): PracticeSession {
  return { sessionId: newId(), items: practiceItems(exam, scope, attempts), position: 0, results: [] }
}

/** An unfinished session, matched to the Library's content. */
export interface ResumablePractice extends Omit<PracticeSession, 'results'> {
  certification: Certification
  exam: Exam
  scope: PracticeScope
}

/**
 * The saved session with the Questions that are still in the Question Bank. If an app update
 * removed the one the learner was on, the session goes on at the next that remains. Undefined
 * if the Exam's Questions are not loaded, if the Library no longer holds it, or if there is no Question left to go on at.
 */
export function resumablePractice(library: Library, saved: UnfinishedPractice): ResumablePractice | undefined {
  const { certification, exam: outline } = findExam(library, saved.certificationId, saved.examCode)
  const exam = outline && library.loadedExam(outline)
  if (!certification || !exam) return undefined

  const { sessionId, scope, questionIds } = saved
  const byId = new Map(itemsInScope(exam, scope).map((item) => [item.question.id, item]))
  const items = questionIds.flatMap((id) => byId.get(id) ?? [])
  const current = questionIds.slice(saved.position).find((id) => byId.has(id))
  if (current === undefined) return undefined

  const position = items.findIndex((item) => item.question.id === current)
  // An answer that the Question no longer takes is dropped, so the Question is asked again.
  const isAnswered =
    saved.answer !== undefined &&
    current === questionIds[saved.position] &&
    answerFits(items[position]!.question, saved.answer.value)
  return { certification, exam, scope, sessionId, items, position, answer: isAnswered ? saved.answer : undefined }
}

/** The session to go on with. Its earlier answers come from the Attempts it recorded, for the summary. */
export function resumedPractice(practice: ResumablePractice, attempts: Attempt[]): PracticeSession {
  const { sessionId, items, position, answer } = practice
  // A Question that an app update changed may have been asked twice. Only its latest Attempt counts.
  const latest = new Map(
    attempts.filter((attempt) => attempt.sessionId === sessionId).map((attempt) => [attempt.questionId, attempt]),
  )
  const results = [...latest.values()].flatMap(({ questionId, pointsEarned, pointsAvailable }) => {
    const index = items.findIndex((item) => item.question.id === questionId)
    // The Question on screen counts once it is answered.
    if (index === -1 || (index === position && !answer)) return []
    return [{ item: items[index]!, pointsEarned, pointsAvailable }]
  })
  return { sessionId, items, position, answer, results }
}

/** The Questions answered and their Points, for each Objective in the order the learner met them. */
export function resultsByObjective(
  results: PracticeResult[],
): (Points & { objective: Objective; questions: number })[] {
  const byObjective = new Map<Objective, PracticeResult[]>()
  for (const result of results) {
    byObjective.set(result.item.objective, [...(byObjective.get(result.item.objective) ?? []), result])
  }
  return [...byObjective].map(([objective, ofObjective]) => ({
    objective,
    questions: ofObjective.length,
    ...totalPoints(ofObjective),
  }))
}
