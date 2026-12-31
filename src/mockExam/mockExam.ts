/**
 * What a Mock Exam holds and how it is scored.
 *
 * Questions are spread across the Exam's Domains by official weighting, up to the
 * Exam's Question limit. If a Domain has too few Questions for its share, the whole Mock
 * Exam is made smaller, so that the weightings still hold. Which Questions each Domain gives, and their order, are random.
 */

import type { Domain, Exam } from '@/content/library'
import type { Question } from '@/content/questions'
import { interactionTypeFor, practisableQuestions } from '@/interactions'

/** How big a Mock Exam the Question Bank allows. */
export interface MockExamPlan {
  /** The number of Questions from each Domain, in Exam order. */
  share: number[]
  /** The number of Questions in all: 0 if a Domain has none, as the weightings then cannot hold. */
  size: number
  /** The Domains with too few Questions for a Mock Exam at the Exam's Question limit. */
  shortDomains: Domain[]
  /** The Domains with no Questions at all. */
  emptyDomains: Domain[]
}

export function planMockExam(exam: Exam): MockExamPlan {
  const available = exam.domains.map((domain) => questionsIn(domain).length)
  const fits = (share: number[]) => share.every((count, index) => count <= available[index]!)

  const fullShare = spread(exam.domains, exam.questionLimit)
  const shortDomains = exam.domains.filter((_, index) => available[index]! < fullShare[index]!)
  const emptyDomains = exam.domains.filter((_, index) => available[index] === 0)

  let size = emptyDomains.length > 0 ? 0 : exam.questionLimit
  while (!fits(spread(exam.domains, size))) size--
  return { share: spread(exam.domains, size), size, shortDomains, emptyDomains }
}

/** A new Mock Exam's Questions, in the order the learner meets them. */
export function mockExamQuestions(exam: Exam): Question[] {
  const { share } = planMockExam(exam)
  return shuffled(exam.domains.flatMap((domain, index) => shuffled(questionsIn(domain)).slice(0, share[index])))
}

/** The learner's answers, by Question ID, in the order given. A Question with no entry was not answered. */
export type MockExamAnswers = ReadonlyMap<string, unknown>

export interface MockExamResult {
  pointsEarned: number
  pointsAvailable: number
  unanswered: number
  /** An estimate on the Exam's scale, as a whole number. */
  scaledScore: number
  passed: boolean
}

/** Scores every Question of a Mock Exam. An unanswered Question earns nothing, but its Points still count as available. */
export function mockExamResult(exam: Exam, questions: Question[], answers: MockExamAnswers): MockExamResult {
  let pointsEarned = 0
  let pointsAvailable = 0
  for (const question of questions) {
    const interaction = interactionTypeFor(question)!
    pointsAvailable += interaction.parts(question)
    if (answers.has(question.id)) pointsEarned += interaction.score(question, answers.get(question.id))
  }

  // A straight line from the bottom of the scale to the top. It is rounded down, so a
  // score just under the pass mark never reads as having reached it.
  const { min, max } = exam.scale
  const scaledScore = min + Math.floor(((max - min) * pointsEarned) / pointsAvailable)
  return {
    pointsEarned,
    pointsAvailable,
    unanswered: questions.filter((question) => !answers.has(question.id)).length,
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
  const share = exact.map(Math.floor)
  const left = size - share.reduce((sum, count) => sum + count, 0)
  const byRemainder = domains.map((_, index) => index).sort((a, b) => exact[b]! - share[b]! - (exact[a]! - share[a]!))
  for (const index of byRemainder.slice(0, left)) share[index]!++
  return share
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
