import type { Objective } from '@/content/library'
import type { Question } from '@/content/questions'
import type { InteractionType } from './interactionType'
import { matching } from './matching'
import { multipleAnswerChoice } from './multipleAnswerChoice'
import { ordering } from './ordering'
import { singleAnswerChoice } from './singleAnswerChoice'

type QuestionOfType<T extends Question['type']> = Extract<Question, { type: T }>

/**
 * Every Interaction Type the app can present, by its `type` in the Question Bank.
 * Each module's answer type is its own, so the registry erases it.
 */
const interactionTypes: { [T in Question['type']]?: InteractionType<QuestionOfType<T>, any> } = {
  'single-answer-choice': singleAnswerChoice,
  'multiple-answer-choice': multipleAnswerChoice,
  matching,
  ordering,
}

/**
 * The Interaction Type that presents `question`, or undefined if the app
 * cannot present it yet. Its answers are opaque outside the module.
 */
export function interactionTypeFor(question: Question): InteractionType<Question, unknown> | undefined {
  return interactionTypes[question.type] as InteractionType<Question, unknown> | undefined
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
