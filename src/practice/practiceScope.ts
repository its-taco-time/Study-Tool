/**
 * What a Practice session covers and the order it serves Questions in.
 *
 * The scope is a whole Exam, or any mix of its Domains and Objectives.
 * Questions the learner has never attempted come first; the rest follow.
 * Within each group, Questions keep their Question Bank order.
 */

import type { Exam, Objective } from '@/content/library'
import type { Question } from '@/content/questions'
import type { Attempt } from '@/storage/learnerStore'

/** Chosen Domains and Objectives, by official number. Neither chosen means the whole Exam. */
export interface PracticeScope {
  domains: string[]
  objectives: string[]
}

/** One Question of a Practice session, with the Objective it tests. */
export interface PracticeItem {
  question: Question
  objective: Objective
}

const DOMAIN = 'domain'
const OBJECTIVE = 'objective'

export function isWholeExam(scope: PracticeScope): boolean {
  return scope.domains.length === 0 && scope.objectives.length === 0
}

/** The scope as URL search parameters, such as `?domain=1.0&objective=2.1`. */
export function scopeSearch(scope: PracticeScope): string {
  const params = new URLSearchParams()
  for (const domain of scope.domains) params.append(DOMAIN, domain)
  for (const objective of scope.objectives) params.append(OBJECTIVE, objective)
  const search = params.toString()
  return search ? `?${search}` : ''
}

export function scopeFromSearch(params: URLSearchParams): PracticeScope {
  return { domains: params.getAll(DOMAIN), objectives: params.getAll(OBJECTIVE) }
}

/** The Objectives the scope covers, in Exam order, each once. */
export function objectivesInScope(exam: Exam, scope: PracticeScope): Objective[] {
  const whole = isWholeExam(scope)
  return exam.domains.flatMap((domain) =>
    whole || scope.domains.includes(domain.number)
      ? domain.objectives
      : domain.objectives.filter((objective) => scope.objectives.includes(objective.number)),
  )
}

/** The session's Questions: never-attempted ones first, then the rest, each group in Question Bank order. */
export function practiceItems(exam: Exam, scope: PracticeScope, attempts: Attempt[]): PracticeItem[] {
  const attempted = new Set(attempts.map((attempt) => attempt.questionId))
  const items = objectivesInScope(exam, scope).flatMap((objective) =>
    objective.questions.map((question) => ({ question, objective })),
  )
  return [
    ...items.filter((item) => !attempted.has(item.question.id)),
    ...items.filter((item) => attempted.has(item.question.id)),
  ]
}

/** The scope as the learner reads it, such as "1.0 Widgets, 2.1". */
export function scopeLabel(exam: Exam, scope: PracticeScope): string {
  if (isWholeExam(scope)) return exam.name
  return [
    ...exam.domains
      .filter((domain) => scope.domains.includes(domain.number))
      .map((domain) => `${domain.number} ${domain.name}`),
    ...exam.domains
      .filter((domain) => !scope.domains.includes(domain.number))
      .flatMap((domain) => domain.objectives)
      .filter((objective) => scope.objectives.includes(objective.number))
      .map((objective) => objective.number),
  ].join(', ')
}
