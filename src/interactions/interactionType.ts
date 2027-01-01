import type { ComponentType } from 'react'
import type { Interaction, PerformanceBasedQuestion } from '@/content/questions'

/** How a screen gives a Question to its answer controls, and hears back from them. */
export interface AnsweringProps<Q extends Interaction | PerformanceBasedQuestion, Answer> {
  question: Q
  /** What the controls start with, such as an answer the learner gave earlier and may change. */
  initialAnswer?: Answer
  /** Called on every change. The answer is `complete` once it could be submitted. */
  onChange?: (answer: Answer, complete: boolean) => void
  onSubmit: (answer: Answer) => void
}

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
  /** Shows the Question's answer controls, which report each change and the submitted answer. */
  Answering: ComponentType<AnsweringProps<Q, Answer>>
  /**
   * Shows the given answer against the answer key, with why each wrong choice is wrong.
   * Without an answer, because the learner gave none or it no longer fits, it shows only the answer key.
   */
  Feedback: ComponentType<{ question: Q; answer?: Answer }>
  /**
   * Whether a saved answer can still be given to the Question: it is in the form this Interaction Type
   * captures, and everything it refers to is there. An app update may have changed the Question since.
   */
  fits: (question: Q, answer: unknown) => boolean
  /** Whether an answer could be submitted, rather than being only part-way. */
  isComplete: (question: Q, answer: Answer) => boolean
  /** The number of Parts, which is also the Points available. */
  parts: (question: Q) => number
  /** The Points earned: one for each Part answered correctly. */
  score: (question: Q, answer: Answer) => number
}
