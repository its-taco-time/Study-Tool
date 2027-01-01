/**
 * Mistake review: a Question whose latest Attempt did not earn every Point comes
 * back a few days later, until it is answered right. Worked out from the
 * Attempts, never stored (ADR-0001).
 */

import type { Attempt } from '@/storage/learnerStore'

/** How many days after a miss a Question comes back. */
const REVIEW_AFTER_DAYS = 3

export interface MissedQuestion {
  questionId: string
  /** How many days until it is due for review: 0 once it is. */
  daysLeft: number
}

/** The missed Questions, the longest-missed first, from Attempts given oldest first. */
export function missedQuestions(attempts: Attempt[], now = new Date()): MissedQuestion[] {
  const latest = new Map(attempts.map((attempt) => [attempt.questionId, attempt]))
  return [...latest.values()]
    .filter((attempt) => attempt.pointsEarned < attempt.pointsAvailable)
    .sort((a, b) => a.answeredAt.localeCompare(b.answeredAt))
    .map(({ questionId, answeredAt }) => ({
      questionId,
      daysLeft: Math.max(0, REVIEW_AFTER_DAYS - daysBetween(new Date(answeredAt), now)),
    }))
}

/** Calendar days on this device, so a Question missed in the evening is due from the morning. */
function daysBetween(from: Date, to: Date) {
  const day = (date: Date) => Date.UTC(date.getFullYear(), date.getMonth(), date.getDate())
  return Math.round((day(to) - day(from)) / (24 * 60 * 60 * 1000))
}
