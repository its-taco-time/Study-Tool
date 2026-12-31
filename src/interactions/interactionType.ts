import type { ComponentType } from 'react'
import type { Interaction, PerformanceBasedQuestion } from '@/content/questions'

/**
 * One Interaction Type, self-contained: how it renders, how it captures an
 * answer, how it splits into Parts and how it scores.
 *
 * A Performance-Based Question is not an Interaction Type, but it is presented the same
 * way, so that a screen need not know which kind of Question it shows.
 *
 * `Answer` is what the learner gave, in the form this Interaction Type captures it.
 */
export interface InteractionType<Q extends Interaction | PerformanceBasedQuestion, Answer> {
  /** Shows the Question's answer controls and calls `onSubmit` with the learner's answer. */
  Answering: ComponentType<{ question: Q; onSubmit: (answer: Answer) => void }>
  /** Shows the given answer against the answer key, with why each wrong choice is wrong. */
  Feedback: ComponentType<{ question: Q; answer: Answer }>
  /** The number of Parts, which is also the Points available. */
  parts: (question: Q) => number
  /** The Points earned: one for each Part answered correctly. */
  score: (question: Q, answer: Answer) => number
}
