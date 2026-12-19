/**
 * The Question schema. Questions live in one JSON file per Objective:
 *   <certification-folder>/<exam-code>/questions/<objective-number>.json
 * holding `{ "questions": [...] }`.
 */

export interface ChoiceOption {
  /** Unique within its Question; the answer key refers to it. */
  id: string
  text: string
  /** Why this option is wrong. Required on every wrong option. */
  explanation?: string
}

interface QuestionBase {
  /** Stable and unique across the whole Question Bank. Attempts and Reports refer to it. */
  id: string
  /** The number of an Objective in the same Exam, such as "2.1". */
  objective: string
  prompt: string
  /** Why the correct answer is correct. */
  explanation: string
}

export interface SingleAnswerChoiceQuestion extends QuestionBase {
  type: 'single-answer-choice'
  options: ChoiceOption[]
  /** The id of the one correct option. */
  answer: string
}

export interface MultipleAnswerChoiceQuestion extends QuestionBase {
  type: 'multiple-answer-choice'
  /** The "Choose N": how many options the learner must select. */
  choose: number
  options: ChoiceOption[]
  /** The ids of the correct options. */
  answer: string[]
}

/** Something the learner places, or a place it goes, in a matching Question. */
export interface MatchingEntry {
  /** Unique among the Question's options, or among its targets; the answer key refers to it. */
  id: string
  text: string
}

/** One correct pair in a matching Question's answer key. */
export interface MatchingPair {
  /** The id of a target. */
  target: string
  /** The id of the option that belongs on that target. */
  option: string
}

export interface MatchingQuestion extends QuestionBase {
  type: 'matching'
  /** What the learner places, such as port numbers. There may be more options than targets. */
  options: MatchingEntry[]
  /** Where the options go, such as protocols. Each target takes one option. */
  targets: MatchingEntry[]
  /** One pair for each target. Each pair is one Part. */
  answer: MatchingPair[]
}

export type Question = SingleAnswerChoiceQuestion | MultipleAnswerChoiceQuestion | MatchingQuestion
