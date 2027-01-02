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

import { type Domain, type Exam, type Objective, objectivesOf, questionsIn } from '@/content/library'
import { type Points, totalPoints } from '@/scoring/points'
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
  return progressOf(objectivesOf(exam).map((objective) => tally(objective, attempts)))
}

/** An Objective the learner is doing well in, with its Domain. */
export interface Strength {
  domain: Domain
  objective: Objective
  progress: Progress
}

/** The Exam's Objectives the learner is doing well in, highest Mastery first. */
export function strengths(exam: Exam, attempts: Attempt[]): Strength[] {
  return exam.domains
    .flatMap((domain) =>
      domain.objectives.map((objective) => ({
        domain,
        objective,
        progress: objectiveProgress(objective, attempts),
        attempted: attemptsOn(objective, attempts).length,
      })),
    )
    .filter((each) => each.attempted >= STRONG_ATTEMPTS && wholePercent(each.progress) >= STRONG_MASTERY * 100)
    .sort((a, b) => wholePercent(b.progress) - wholePercent(a.progress))
}

/** The sets of Questions graphed apart, in the order the graph lists them. */
export const QUESTION_SETS = ['standard', 'harder'] as const
export type QuestionSet = (typeof QUESTION_SETS)[number]

/** The Points from one day's Attempts, for each set of Questions answered that day. */
export type Day = {
  /** The start of the day, in the device's time zone. */
  date: Date
} & Partial<Record<QuestionSet, Points>>

/** Mastery as the learner reads it, so that a figure shown as 80% counts as 80%. */
const wholePercent = ({ mastery = 0 }: Progress) => Math.round(mastery * 100)

/**
 * Points on each day the learner answered this Exam's Questions, from Attempts given oldest first.
 * Harder Questions are counted apart from the rest, whether they were met in Practice or a Mock Exam.
 */
export function dailyPoints(exam: Exam, attempts: Attempt[]): Day[] {
  const harder = new Set(questionsIn(exam).flatMap((question) => (question.harder ? [question.id] : [])))
  const days = new Map<number, Attempt[]>()
  for (const attempt of attemptsOn(exam, attempts)) {
    const day = new Date(attempt.answeredAt).setHours(0, 0, 0, 0)
    const onDay = days.get(day)
    if (onDay) onDay.push(attempt)
    else days.set(day, [attempt])
  }
  return [...days].map(([day, onDay]) => {
    const result: Day = { date: new Date(day) }
    for (const set of QUESTION_SETS) {
      const ofSet = onDay.filter((attempt) => harder.has(attempt.questionId) === (set === 'harder'))
      if (ofSet.length > 0) result[set] = totalPoints(ofSet)
    }
    return result
  })
}

/** How many Objectives the learner's weak spots are. */
const WEAK_SPOTS = 3

/**
 * The Objectives with the lowest Mastery, lowest first. One never attempted, at full
 * Mastery, or that the learner is doing well in, is not weak.
 */
export function weakSpots(exam: Exam, attempts: Attempt[]): { objective: Objective; mastery: number }[] {
  const strong = new Set(strengths(exam, attempts).map((each) => each.objective))
  return objectivesOf(exam)
    .flatMap((objective) => {
      const { mastery } = objectiveProgress(objective, attempts)
      return mastery === undefined || mastery === 1 || strong.has(objective) ? [] : [{ objective, mastery }]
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
  const onObjective = attemptsOn(objective, attempts)
  const recent = onObjective.slice(-MASTERY_WINDOW)
  return {
    ...totalPoints(recent),
    questionsAttempted: new Set(onObjective.map((attempt) => attempt.questionId)).size,
    questions: objective.questions.length,
  }
}

/** The Attempts on the Questions of an Objective or a whole Exam. */
export function attemptsOn(part: Objective | Exam, attempts: Attempt[]): Attempt[] {
  const questions = 'questions' in part ? part.questions : questionsIn(part)
  const questionIds = new Set(questions.map((question) => question.id))
  return attempts.filter((attempt) => questionIds.has(attempt.questionId))
}
