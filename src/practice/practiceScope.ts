/**
 * What a Practice session covers and the order it serves Questions in.
 *
 * The scope is a whole Exam, any mix of its Domains and Objectives, or the Exam's
 * missed Questions that are due for review, which are served longest-missed first.
 * Otherwise, Questions the learner has never attempted come first; the rest follow.
 * Within each group, Questions keep their Question Bank order.
 */

import type { Exam, Objective } from '@/content/library'
import type { Question } from '@/content/questions'
import { missedQuestions } from '@/review/missedQuestions'
import type { Attempt } from '@/storage/learnerStore'

/** Chosen Domains and Objectives, by official number. Neither chosen means the whole Exam. */
export interface PracticeScope {
  domains: string[]
  objectives: string[]
  /** Only the missed Questions due for review, from the whole Exam. */
  review?: boolean
}

/** One Question of a Practice session, with the Objective it tests. */
export interface PracticeItem {
  question: Question
  objective: Objective
}

/** Every Question of the Exam. */
export const WHOLE_EXAM: PracticeScope = { domains: [], objectives: [] }

const DOMAIN = 'domain'
const OBJECTIVE = 'objective'
const REVIEW = 'review'

/** No Domain or Objective is chosen. */
function choosesNothing(scope: PracticeScope): boolean {
  return scope.domains.length === 0 && scope.objectives.length === 0
}

export function isWholeExam(scope: PracticeScope): boolean {
  return choosesNothing(scope) && !scope.review
}

/** The scope as URL search parameters, such as `?domain=1.0&objective=2.1`. */
export function scopeSearch(scope: PracticeScope): string {
  const params = new URLSearchParams()
  for (const domain of scope.domains) params.append(DOMAIN, domain)
  for (const objective of scope.objectives) params.append(OBJECTIVE, objective)
  if (scope.review) params.append(REVIEW, '1')
  const search = params.toString()
  return search ? `?${search}` : ''
}

export function scopeFromSearch(params: URLSearchParams): PracticeScope {
  const scope = { domains: params.getAll(DOMAIN), objectives: params.getAll(OBJECTIVE) }
  return params.has(REVIEW) ? { ...scope, review: true } : scope
}

/** The Objectives the scope covers, in Exam order, each once. */
export function objectivesInScope(exam: Exam, scope: PracticeScope): Objective[] {
  const whole = choosesNothing(scope)
  return exam.domains.flatMap((domain) =>
    whole || scope.domains.includes(domain.number)
      ? domain.objectives
      : domain.objectives.filter((objective) => scope.objectives.includes(objective.number)),
  )
}

/** Every Question the scope covers, in Question Bank order. */
export function itemsInScope(exam: Exam, scope: PracticeScope): PracticeItem[] {
  return objectivesInScope(exam, scope).flatMap((objective) =>
    objective.questions.map((question) => ({ question, objective })),
  )
}

/** The Questions of a new session, in the order they are served. */
export function practiceItems(exam: Exam, scope: PracticeScope, attempts: Attempt[]): PracticeItem[] {
  const items = itemsInScope(exam, scope)
  if (scope.review) {
    const byId = new Map(items.map((item) => [item.question.id, item]))
    return missedQuestions(attempts)
      .filter((missed) => missed.daysLeft === 0)
      .flatMap((missed) => byId.get(missed.questionId) ?? [])
  }
  const attempted = new Set(attempts.map((attempt) => attempt.questionId))
  return [
    ...items.filter((item) => !attempted.has(item.question.id)),
    ...items.filter((item) => attempted.has(item.question.id)),
  ]
}

/** The scope as the learner reads it, such as "1.0 Widgets, 2.1". */
export function scopeLabel(exam: Exam, scope: PracticeScope): string {
  if (scope.review) return 'Mistake review'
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
