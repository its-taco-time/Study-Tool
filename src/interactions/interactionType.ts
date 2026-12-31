import type { ComponentType } from 'react'
import type { Question } from '@/content/questions'

/**
 * One Interaction Type, self-contained: how it renders, how it captures an
 * answer, how it splits into Parts and how it scores.
 *
 * `Answer` is what the learner gave, in the form this Interaction Type captures it.
 */
export interface InteractionType<Q extends Question, Answer> {
  /** Shows the Question's answer controls and calls `onSubmit` with the learner's answer. */
  Answering: ComponentType<{ question: Q; onSubmit: (answer: Answer) => void }>
  /**
   * Shows the given answer against the answer key, with why each wrong choice is wrong.
   * Without an answer, for a Question left unanswered, it shows only the answer key.
   */
  Feedback: ComponentType<{ question: Q; answer?: Answer }>
  /** The number of Parts, which is also the Points available. */
  parts: (question: Q) => number
  /** The Points earned: one for each Part answered correctly. */
  score: (question: Q, answer: Answer) => number
}
