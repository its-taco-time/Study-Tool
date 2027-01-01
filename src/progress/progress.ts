/**
 * Mastery and Coverage, always calculated from Attempts and never stored (ADR-0001).
 *
 * For one Objective:
 *   Mastery  = Points earned ÷ Points available over the 10 most recent Attempts on its Questions
 *   Coverage = distinct Questions attempted ÷ Questions in the Objective
 *
 * A Domain or Exam pools its Objectives: Mastery adds up each Objective's
 * recent Points, and Coverage counts Questions across all of them. So every
 * Objective counts, however recently it was practised.
 */

import type { Domain, Exam, Objective } from '@/content/library'
import { totalPoints } from '@/scoring/points'
import type { Attempt } from '@/storage/learnerStore'

/** How many of an Objective's most recent Attempts Mastery looks at. */
const MASTERY_WINDOW = 10

export interface Progress {
  /** Share of available Points earned, from 0 to 1. Undefined with no Attempts. */
  mastery?: number
  /** Share of Questions attempted at least once, from 0 to 1. Undefined with no Questions. */
  coverage?: number
}

interface Tally {
  pointsEarned: number
  pointsAvailable: number
  questionsAttempted: number
  questions: number
}

export function objectiveProgress(objective: Objective, attempts: Attempt[]): Progress {
  return progressOf([tally(objective, attempts)])
}

export function domainProgress(domain: Domain, attempts: Attempt[]): Progress {
  return progressOf(domain.objectives.map((objective) => tally(objective, attempts)))
}

export function examProgress(exam: Exam, attempts: Attempt[]): Progress {
  return progressOf(exam.domains.flatMap((domain) => domain.objectives.map((objective) => tally(objective, attempts))))
}

/** How many Objectives the learner's weak spots are. */
const WEAK_SPOTS = 3

/** The Objectives with the lowest Mastery, lowest first. One never attempted, or at full Mastery, is not weak. */
export function weakSpots(exam: Exam, attempts: Attempt[]): { objective: Objective; mastery: number }[] {
  return exam.domains
    .flatMap((domain) => domain.objectives)
    .flatMap((objective) => {
      const { mastery } = objectiveProgress(objective, attempts)
      return mastery === undefined || mastery === 1 ? [] : [{ objective, mastery }]
    })
    .sort((a, b) => a.mastery - b.mastery)
    .slice(0, WEAK_SPOTS)
}

function progressOf(tallies: Tally[]): Progress {
  const total = (key: keyof Tally) => tallies.reduce((sum, t) => sum + t[key], 0)
  const pointsAvailable = total('pointsAvailable')
  const questions = total('questions')
  return {
    mastery: pointsAvailable > 0 ? total('pointsEarned') / pointsAvailable : undefined,
    coverage: questions > 0 ? total('questionsAttempted') / questions : undefined,
  }
}

/** One Objective's figures, from Attempts given oldest first. */
function tally(objective: Objective, attempts: Attempt[]): Tally {
  const questionIds = new Set(objective.questions.map((question) => question.id))
  const onObjective = attempts.filter((attempt) => questionIds.has(attempt.questionId))
  const recent = onObjective.slice(-MASTERY_WINDOW)
  return {
    ...totalPoints(recent),
    questionsAttempted: new Set(onObjective.map((attempt) => attempt.questionId)).size,
    questions: questionIds.size,
  }
}
