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

/** The Mastery an Objective needs to count as one the learner is doing well in. */
export const STRONG_MASTERY = 0.8
/** The Attempts it also needs, so that one lucky answer is not enough. */
export const STRONG_ATTEMPTS = 3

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

/** An Objective the learner is doing well in, with its Domain. */
export interface Strength {
  domain: Domain
  objective: Objective
  mastery: number
}

/** The Exam's Objectives the learner is doing well in, highest Mastery first. */
export function strengths(exam: Exam, attempts: Attempt[]): Strength[] {
  return exam.domains
    .flatMap((domain) =>
      domain.objectives.map((objective) => ({
        domain,
        objective,
        mastery: objectiveProgress(objective, attempts).mastery ?? 0,
        attempted: attemptsOn(objective, attempts).length,
      })),
    )
    .filter((each) => each.attempted >= STRONG_ATTEMPTS && each.mastery >= STRONG_MASTERY)
    .sort((a, b) => b.mastery - a.mastery)
}

/** The Points from one day's Attempts. */
export interface Day {
  /** The start of the day, in the device's time zone. */
  date: Date
  pointsEarned: number
  pointsAvailable: number
}

/** Points on each day the learner answered this Exam's Questions, from Attempts given oldest first. */
export function dailyPoints(exam: Exam, attempts: Attempt[]): Day[] {
  const objectives = exam.domains.flatMap((domain) => domain.objectives)
  const onExam = new Set(objectives.flatMap((objective) => objective.questions.map((question) => question.id)))
  const days = new Map<number, Attempt[]>()
  for (const attempt of attempts) {
    if (!onExam.has(attempt.questionId)) continue
    const day = new Date(attempt.answeredAt).setHours(0, 0, 0, 0)
    days.set(day, [...(days.get(day) ?? []), attempt])
  }
  return [...days].map(([day, onDay]) => ({ date: new Date(day), ...totalPoints(onDay) }))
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
  const onObjective = attemptsOn(objective, attempts)
  const recent = onObjective.slice(-MASTERY_WINDOW)
  return {
    ...totalPoints(recent),
    questionsAttempted: new Set(onObjective.map((attempt) => attempt.questionId)).size,
    questions: objective.questions.length,
  }
}

function attemptsOn(objective: Objective, attempts: Attempt[]): Attempt[] {
  const questionIds = new Set(objective.questions.map((question) => question.id))
  return attempts.filter((attempt) => questionIds.has(attempt.questionId))
}
