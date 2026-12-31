import type { Interaction } from '@/content/questions'
import type { InteractionType } from './interactionType'
import { hotspot } from './hotspot'
import { matching } from './matching'
import { multipleAnswerChoice } from './multipleAnswerChoice'
import { ordering } from './ordering'
import { simulatedConfigForm } from './simulatedConfigForm'
import { simulatedTerminal } from './simulatedTerminal'
import { singleAnswerChoice } from './singleAnswerChoice'

type InteractionOfType<T extends Interaction['type']> = Extract<Interaction, { type: T }>

/**
 * Every Interaction Type the app can present, by its `type` in the Question Bank.
 * Each module's answer type is its own, so the registry erases it.
 */
export const interactionTypes: { [T in Interaction['type']]: InteractionType<InteractionOfType<T>, any> } = {
  'single-answer-choice': singleAnswerChoice,
  'multiple-answer-choice': multipleAnswerChoice,
  matching,
  ordering,
  hotspot,
  'simulated-terminal': simulatedTerminal,
  'simulated-config-form': simulatedConfigForm,
}
