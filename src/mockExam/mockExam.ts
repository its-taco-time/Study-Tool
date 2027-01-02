/**
 * What a Mock Exam holds and how it is scored.
 *
 * Questions are spread across the Exam's Domains by official weighting, up to the
 * Exam's Question limit. If a Domain has too few Questions for its share, the whole Mock
 * Exam is made smaller, so that the weightings still hold. Which Questions each Domain gives, and their order, are random,
 * except that Performance-Based Questions come first. The learner can limit a Mock Exam
 * to the harder Questions, which keeps the same weightings.
 */

import {
  type Certification,
  type Domain,
  type Exam,
  type ExamOutline,
  findExam,
  type Library,
  questionsIn,
} from '@/content/library'
import type { Question } from '@/content/questions'
import { answerFits, interactionTypeFor, scoreAnswer } from '@/interactions'
import { type Points, totalPoints } from '@/scoring/points'
import type { NewAttempt, NewMockExamRecord, ScoredQuestion, UnfinishedMockExam } from '@/storage/learnerStore'

/** How big a Mock Exam the Question Bank allows. */
export interface MockExamPlan {
  /** The number of Questions from each Domain, in Exam order. */
  counts: number[]
  /** The number of Questions in all: 0 if a Domain has none, as the weightings then cannot hold. */
  size: number
  /** The Domains with too few Questions for a Mock Exam at the Exam's Question limit. */
  shortDomains: Domain[]
  /** The Domains with no Questions at all. */
  emptyDomains: Domain[]
}

export function planMockExam(exam: Exam, harderOnly = false): MockExamPlan {
  const available = exam.domains.map((domain) => questionsFor(domain, harderOnly).length)
  const fits = (counts: number[]) => counts.every((count, index) => count <= available[index]!)

  const fullCounts = spread(exam.domains, exam.questionLimit)
  const shortDomains = exam.domains.filter((_, index) => available[index]! < fullCounts[index]!)
  const emptyDomains = exam.domains.filter((_, index) => available[index] === 0)

  let size = emptyDomains.length > 0 ? 0 : exam.questionLimit
  while (!fits(spread(exam.domains, size))) size--
  return { counts: spread(exam.domains, size), size, shortDomains, emptyDomains }
}

/** The Questions of a Domain that a Mock Exam can draw from. */
function questionsFor(domain: Domain, harderOnly: boolean): Question[] {
  const questions = questionsIn(domain)
  return harderOnly ? questions.filter((question) => question.harder) : questions
}

/** Whether the Exam has any harder Questions, so that a Mock Exam can be limited to them. */
export const hasHarderQuestions = (exam: Exam) => questionsIn(exam).some((question) => question.harder)

/** A new Mock Exam's Questions, in the order the learner meets them: Performance-Based Questions first, as in the real Exam. */
function drawMockExam(exam: Exam, harderOnly: boolean): Question[] {
  const { counts } = planMockExam(exam, harderOnly)
  const drawn = shuffled(
    exam.domains.flatMap((domain, index) => shuffled(questionsFor(domain, harderOnly)).slice(0, counts[index])),
  )
  return [
    ...drawn.filter((question) => question.type === 'performance-based'),
    ...drawn.filter((question) => question.type !== 'performance-based'),
  ]
}

/** The learner's answer to one Question of a Mock Exam. */
export interface MockExamAnswer {
  question: Question
  answer: unknown
  /** When the Question was answered, as an ISO 8601 time in UTC. */
  answeredAt: string
}

/** What the learner has given so far for one Question. */
export interface AnswerSoFar extends MockExamAnswer {
  /** False while the answer is only part-way, such as one of "Choose 2". It then counts as unanswered. */
  complete: boolean
}

/** How far the learner is in a Mock Exam. */
export interface MockExamProgress {
  /** The index of the Question the learner is on. */
  position: number
  /** At most one for each Question. */
  answers: AnswerSoFar[]
  /** The ids of the Questions Marked for Review. */
  marked: string[]
  /** How long the Mock Exam has been open in the foreground, in milliseconds. */
  timeUsed: number
}

/** A Mock Exam under way: its ID, its Questions, and how far the learner was when it was started or resumed. */
export interface MockExamSession {
  sessionId: string
  questions: Question[]
  progress: MockExamProgress
  /** The Mock Exam drew from the harder Questions only. */
  harderOnly?: boolean
}

export function newMockExam(exam: Exam, sessionId: string, harderOnly = false): MockExamSession {
  const progress = { position: 0, answers: [], marked: [], timeUsed: 0 }
  return { sessionId, questions: drawMockExam(exam, harderOnly), progress, ...(harderOnly && { harderOnly }) }
}

/** The Exam's time limit, in milliseconds. */
export const timeLimitOf = (exam: ExamOutline) => exam.timeLimitMinutes * 60_000

/** The answers with this one in place of any earlier one to the same Question. The latest change comes last. */
export function answersWith(
  answers: AnswerSoFar[],
  question: Question,
  answer: unknown,
  complete: boolean,
): AnswerSoFar[] {
  const others = answers.filter((given) => given.question.id !== question.id)
  return [...others, { question, answer, complete, answeredAt: new Date().toISOString() }]
}

/** How far the learner is, as it is saved so the Mock Exam can be resumed. `resumableMockExam` reads it back. */
export function savedMockExam(
  certification: Certification,
  exam: ExamOutline,
  { sessionId, questions, harderOnly }: Pick<MockExamSession, 'sessionId' | 'questions' | 'harderOnly'>,
  { position, answers, marked, timeUsed }: MockExamProgress,
): UnfinishedMockExam {
  return {
    sessionId,
    certificationId: certification.id,
    examCode: exam.code,
    questionIds: questions.map((question) => question.id),
    marked,
    answers: answers.map(({ question, ...given }) => ({ questionId: question.id, ...given })),
    position,
    timeUsed,
    ...(harderOnly && { harderOnly }),
  }
}

/** What a finished Mock Exam records: its result, and an Attempt for each answered Question. An unanswered one is not an Attempt, so it does not affect progress. */
export function mockExamSubmission(
  exam: Exam,
  { sessionId, questions, harderOnly }: Pick<MockExamSession, 'sessionId' | 'questions' | 'harderOnly'>,
  answers: MockExamAnswer[],
  timedOut: boolean,
): { record: NewMockExamRecord; attempts: NewAttempt[] } {
  return {
    record: {
      sessionId,
      examCode: exam.code,
      questions: scoreMockExam(exam, questions, answers),
      timedOut,
      ...(harderOnly && { harderOnly }),
    },
    attempts: answers.map(({ question, answer, answeredAt }) => ({
      questionId: question.id,
      answer,
      answeredAt,
      ...scoreAnswer(question, answer),
      sessionId,
    })),
  }
}

/** An unfinished Mock Exam, matched to the Library's content. */
export interface ResumableMockExam extends MockExamSession {
  certification: Certification
  exam: Exam
}

/** Undefined if the Exam's Questions are not loaded, or if an app update removed the Exam or any of the Questions, as it is then no longer the same Mock Exam. */
export function resumableMockExam(library: Library, saved: UnfinishedMockExam): ResumableMockExam | undefined {
  const { certification, exam: outline } = findExam(library, saved.certificationId, saved.examCode)
  const exam = outline && library.loadedExam(outline)
  if (!certification || !exam) return undefined

  const byId = new Map(questionsIn(exam).map((question) => [question.id, question]))
  if (!saved.questionIds.every((id) => byId.has(id))) return undefined

  return {
    certification,
    exam,
    sessionId: saved.sessionId,
    ...(saved.harderOnly && { harderOnly: saved.harderOnly }),
    questions: saved.questionIds.map((id) => byId.get(id)!),
    progress: {
      position: saved.position,
      // An app update may have changed a Question since. An answer that no longer fits it is dropped, and
      // one that is now only part-way, such as in a scenario that gained a Task, no longer counts as answered.
      answers: saved.answers
        .map(({ questionId, ...given }) => ({ question: byId.get(questionId)!, ...given }))
        .filter(({ question, answer }) => answerFits(question, answer))
        .map(({ complete = true, ...given }) => ({
          ...given,
          complete: complete && interactionTypeFor(given.question).isComplete(given.question, given.answer),
        })),
      marked: saved.marked ?? [],
      timeUsed: saved.timeUsed,
    },
  }
}

export interface MockExamResult extends Points {
  unanswered: number
  /** An estimate on the Exam's scale, as a whole number. */
  scaledScore: number
  passed: boolean
}

/**
 * Scores every Question of a Mock Exam, in the order asked. An unanswered Question earns
 * nothing, but its Points still count as available.
 */
export function scoreMockExam(exam: Exam, questions: Question[], answers: MockExamAnswer[]): ScoredQuestion[] {
  const domainNumbers = new Map(
    exam.domains.flatMap((domain) => questionsIn(domain).map((question) => [question.id, domain.number])),
  )
  return questions.map((question) => {
    const given = answers.find((answer) => answer.question.id === question.id)
    return {
      questionId: question.id,
      domainNumber: domainNumbers.get(question.id)!,
      ...(given
        ? { answer: { value: given.answer }, ...scoreAnswer(question, given.answer) }
        : { pointsEarned: 0, pointsAvailable: interactionTypeFor(question).parts(question) }),
    }
  })
}

/** The result of a Mock Exam on `exam`, from its scored Questions. */
export function mockExamResult(exam: ExamOutline, questions: ScoredQuestion[]): MockExamResult {
  const { pointsEarned, pointsAvailable } = totalPoints(questions)

  // A straight line from the bottom of the scale to the top. It is rounded down, so a
  // score just under the pass mark never reads as having reached it.
  const { min, max } = exam.scale
  const scaledScore = min + Math.floor(((max - min) * pointsEarned) / pointsAvailable)
  return {
    pointsEarned,
    pointsAvailable,
    unanswered: questions.filter((question) => !question.answer).length,
    scaledScore,
    passed: scaledScore >= exam.passMark,
  }
}

/** The percentage of Points earned, to one decimal place and rounded down, so only a perfect result reads 100%. */
export function percentage(pointsEarned: number, pointsAvailable: number) {
  return `${Math.floor((pointsEarned * 1000) / pointsAvailable) / 10}%`
}

/** One Domain's share of a Mock Exam result. */
export interface DomainResult extends Points {
  domain: Domain
}

/** The result split by Domain, in Exam order. A Domain that no Question came from is left out. */
export function mockExamResultByDomain(exam: Exam, questions: ScoredQuestion[]): DomainResult[] {
  return exam.domains.flatMap((domain) => {
    const ofDomain = questions.filter((question) => question.domainNumber === domain.number)
    return ofDomain.length > 0 ? [{ domain, ...totalPoints(ofDomain) }] : []
  })
}

/**
 * Splits `size` Questions across the Domains by weighting, in whole Questions that add up
 * to `size`: each Domain gets its share rounded down, and the largest remainders get the rest.
 */
function spread(domains: Domain[], size: number): number[] {
  const totalWeighting = domains.reduce((sum, domain) => sum + domain.weighting, 0)
  const exact = domains.map((domain) => (size * domain.weighting) / totalWeighting)
  const counts = exact.map(Math.floor)
  const left = size - counts.reduce((sum, count) => sum + count, 0)
  const byRemainder = domains.map((_, index) => index).sort((a, b) => exact[b]! - counts[b]! - (exact[a]! - counts[a]!))
  for (const index of byRemainder.slice(0, left)) counts[index]!++
  return counts
}

/** The same items in a random order (Fisher–Yates). */
function shuffled<T>(items: T[]): T[] {
  const result = [...items]
  for (let last = result.length - 1; last > 0; last--) {
    const pick = Math.floor(Math.random() * (last + 1))
    ;[result[last], result[pick]] = [result[pick]!, result[last]!]
  }
  return result
}
