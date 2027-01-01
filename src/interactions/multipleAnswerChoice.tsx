import { useState } from 'react'
import type { MultipleAnswerChoice } from '@/content/questions'
import { isListOfStrings } from '@/content/shapes'
import { ChoiceFeedback, ChoiceForm } from './choiceOptions'
import type { AnsweringProps, InteractionType } from './interactionType'

/** The ids of the options the learner chose. */
type OptionIds = string[]

/** Multiple-answer choice: "Choose N", with one Part per correct option. */
export const multipleAnswerChoice: InteractionType<MultipleAnswerChoice, OptionIds> = {
  Answering,
  Feedback,
  fits: (question, answer) =>
    isListOfStrings(answer) && answer.every((id) => question.options.some((option) => option.id === id)),
  isComplete,
  parts: (question) => question.answer.length,
  score: (question, answer) => answer.filter((id) => question.answer.includes(id)).length,
}

function isComplete(question: MultipleAnswerChoice, answer: OptionIds) {
  return answer.length === question.choose
}

function Answering({ question, initialAnswer, onChange, onSubmit }: AnsweringProps<MultipleAnswerChoice, OptionIds>) {
  const [chosen, setChosen] = useState<OptionIds>(initialAnswer ?? [])

  return (
    <ChoiceForm
      question={question}
      type="checkbox"
      legend={<legend className="mb-2 text-sm font-medium">Choose {question.choose}</legend>}
      isChosen={(option) => chosen.includes(option.id)}
      onChoose={(option, isChosen) => {
        const next = isChosen ? [...chosen, option.id] : chosen.filter((id) => id !== option.id)
        setChosen(next)
        onChange?.(next, isComplete(question, next))
      }}
      canSubmit={isComplete(question, chosen)}
      onSubmit={() => onSubmit(chosen)}
    />
  )
}

function Feedback({ question, answer = [] }: { question: MultipleAnswerChoice; answer?: OptionIds }) {
  return <ChoiceFeedback options={question.options} correct={question.answer} chosen={answer} />
}
