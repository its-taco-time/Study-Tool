import type { Question } from '@/content/questions'
import type { Points } from '@/scoring/points'
import type { InteractionType } from './interactionType'
import { interactionTypes } from './interactionTypes'
import { performanceBased } from './performanceBased'

/** What presents and scores `question`. Its answers are opaque outside the module. */
export function interactionTypeFor(question: Question): InteractionType<Question, unknown> {
  const interaction = question.type === 'performance-based' ? performanceBased : interactionTypes[question.type]
  return interaction as InteractionType<Question, unknown>
}

/**
 * Whether a saved answer is in the form the Question takes now. An app update can change a Question's
 * Interaction Type and keep its ID, and an answer in another form cannot be shown or scored.
 */
export function answerFits(question: Question, answer: unknown): boolean {
  return interactionTypeFor(question).fits(question, answer)
}

/** The Points an answer earns, out of those available for its Question. The answer must fit the Question. */
export function scoreAnswer(question: Question, answer: unknown): Points {
  const interaction = interactionTypeFor(question)
  return { pointsEarned: interaction.score(question, answer), pointsAvailable: interaction.parts(question) }
}
