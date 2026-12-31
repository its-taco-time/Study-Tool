/**
 * What a Mock Exam holds and how it is scored.
 *
 * Questions are spread across the Exam's Domains by official weighting, up to the
 * Exam's Question limit. If a Domain has too few Questions for its share, the whole Mock
 * Exam is made smaller, so that the weightings still hold. Which Questions each Domain gives, and their order, are random,
 * except that Performance-Based Questions come first.
 */

import type { Domain, Exam } from '@/content/library'
import type { Question } from '@/content/questions'
import { interactionTypeFor, practisableQuestions, scoreAnswer } from '@/interactions'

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

export function planMockExam(exam: Exam): MockExamPlan {
  const available = exam.domains.map((domain) => questionsIn(domain).length)
  const fits = (counts: number[]) => counts.every((count, index) => count <= available[index]!)

  const fullCounts = spread(exam.domains, exam.questionLimit)
  const shortDomains = exam.domains.filter((_, index) => available[index]! < fullCounts[index]!)
  const emptyDomains = exam.domains.filter((_, index) => available[index] === 0)

  let size = emptyDomains.length > 0 ? 0 : exam.questionLimit
  while (!fits(spread(exam.domains, size))) size--
  return { counts: spread(exam.domains, size), size, shortDomains, emptyDomains }
}

/** A new Mock Exam's Questions, in the order the learner meets them: Performance-Based Questions first, as in the real Exam. */
export function drawMockExam(exam: Exam): Question[] {
  const { counts } = planMockExam(exam)
  const drawn = shuffled(exam.domains.flatMap((domain, index) => shuffled(questionsIn(domain)).slice(0, counts[index])))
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

export interface MockExamResult {
  pointsEarned: number
  pointsAvailable: number
  unanswered: number
  /** An estimate on the Exam's scale, as a whole number. */
  scaledScore: number
  passed: boolean
}

/** Scores every Question of a Mock Exam. An unanswered Question earns nothing, but its Points still count as available. */
export function mockExamResult(exam: Exam, questions: Question[], answers: MockExamAnswer[]): MockExamResult {
  const pointsAvailable = questions.reduce((sum, question) => sum + interactionTypeFor(question)!.parts(question), 0)
  const pointsEarned = answers.reduce((sum, { question, answer }) => sum + scoreAnswer(question, answer).pointsEarned, 0)

  // A straight line from the bottom of the scale to the top. It is rounded down, so a
  // score just under the pass mark never reads as having reached it.
  const { min, max } = exam.scale
  const scaledScore = min + Math.floor(((max - min) * pointsEarned) / pointsAvailable)
  return {
    pointsEarned,
    pointsAvailable,
    unanswered: questions.length - answers.length,
    scaledScore,
    passed: scaledScore >= exam.passMark,
  }
}

function questionsIn(domain: Domain): Question[] {
  return domain.objectives.flatMap(practisableQuestions)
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
