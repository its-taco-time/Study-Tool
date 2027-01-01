import type { Interaction, InteractionOfType } from '@/content/questions'
import type { InteractionType } from './interactionType'
import { hotspot } from './hotspot'
import { matching } from './matching'
import { multipleAnswerChoice } from './multipleAnswerChoice'
import { ordering } from './ordering'
import { simulatedConfigForm } from './simulatedConfigForm'
import { simulatedTerminal } from './simulatedTerminal'
import { singleAnswerChoice } from './singleAnswerChoice'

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

/** The Interaction Type that presents and scores `interaction`. Its answers are opaque outside the module. */
export function forInteraction<I extends Interaction>(interaction: I): InteractionType<I, unknown> {
  return interactionTypes[interaction.type] as InteractionType<I, unknown>
}
