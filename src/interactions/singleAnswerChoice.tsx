import { useState } from 'react'
import type { SingleAnswerChoice } from '@/content/questions'
import { ChoiceFeedback, ChoiceForm } from './choiceOptions'
import type { AnsweringProps, InteractionType } from './interactionType'

/** The id of the option the learner chose. */
type OptionId = string

/** Single-answer choice: one option is correct, and the Question is one Part. */
export const singleAnswerChoice: InteractionType<SingleAnswerChoice, OptionId> = {
  Answering,
  Feedback,
  fits: (question, answer) => question.options.some((option) => option.id === answer),
  // Any option the learner chose is a whole answer.
  isComplete: () => true,
  parts: () => 1,
  score: (question, answer) => (answer === question.answer ? 1 : 0),
}

function Answering({ question, initialAnswer, onChange, onSubmit }: AnsweringProps<SingleAnswerChoice, OptionId>) {
  const [chosen, setChosen] = useState(initialAnswer)

  return (
    <ChoiceForm
      question={question}
      type="radio"
      legend={<legend className="sr-only">Options</legend>}
      isChosen={(option) => chosen === option.id}
      onChoose={(option) => {
        setChosen(option.id)
        onChange?.(option.id, true)
      }}
      canSubmit={chosen !== undefined}
      onSubmit={() => onSubmit(chosen!)}
    />
  )
}

function Feedback({ question, answer }: { question: SingleAnswerChoice; answer?: OptionId }) {
  return (
    <ChoiceFeedback
      options={question.options}
      correct={[question.answer]}
      chosen={answer === undefined ? [] : [answer]}
    />
  )
}
