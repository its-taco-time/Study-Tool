import type { Objective } from '@/content/library'
import type { Question } from '@/content/questions'
import type { InteractionType } from './interactionType'
import { interactionTypes } from './interactionTypes'
import { performanceBased } from './performanceBased'

/**
 * What presents and scores `question`, or undefined if the app cannot present
 * it yet. Its answers are opaque outside the module.
 */
export function interactionTypeFor(question: Question): InteractionType<Question, unknown> | undefined {
  const interaction = question.type === 'performance-based' ? performanceBased : interactionTypes[question.type]
  return interaction as InteractionType<Question, unknown> | undefined
}

/** The Points an answer earns, out of those available for its Question. */
export function scoreAnswer(question: Question, answer: unknown): { pointsEarned: number; pointsAvailable: number } {
  const interaction = interactionTypeFor(question)!
  return { pointsEarned: interaction.score(question, answer), pointsAvailable: interaction.parts(question) }
}

/** The Objective's Questions whose Interaction Type the app can present. */
export function practisableQuestions(objective: Objective): Question[] {
  return objective.questions.filter((question) => interactionTypeFor(question))
}
