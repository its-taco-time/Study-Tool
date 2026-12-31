import { useState } from 'react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import type { MultipleAnswerChoice } from '@/content/questions'
import type { AnsweringProps, InteractionType } from './interactionType'

/** The ids of the options the learner chose. */
type OptionIds = string[]

/** Multiple-answer choice: "Choose N", with one Part per correct option. */
export const multipleAnswerChoice: InteractionType<MultipleAnswerChoice, OptionIds> = {
  Answering,
  Feedback,
  isComplete,
  parts: (question) => question.answer.length,
  score: (question, answer) => answer.filter((id) => question.answer.includes(id)).length,
}

function isComplete(question: MultipleAnswerChoice, answer: OptionIds) {
  return answer.length === question.choose
}

function Answering({ question, initialAnswer, onChange, onSubmit }: AnsweringProps<MultipleAnswerChoice, OptionIds>) {
  const [chosen, setChosen] = useState<OptionIds>(initialAnswer ?? [])
  const canSubmit = isComplete(question, chosen)

  function choose(next: OptionIds) {
    setChosen(next)
    onChange?.(next, isComplete(question, next))
  }

  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={(event) => {
        event.preventDefault()
        if (canSubmit) onSubmit(chosen)
      }}
    >
      <fieldset className="flex flex-col gap-2">
        <legend className="mb-2 text-sm font-medium">Choose {question.choose}</legend>
        {question.options.map((option) => (
          <label
            key={option.id}
            className="flex cursor-pointer items-center gap-3 rounded-lg border p-3 transition-colors hover:bg-muted/50 has-checked:border-primary has-checked:bg-muted"
          >
            <input
              type="checkbox"
              name={question.id}
              value={option.id}
              checked={chosen.includes(option.id)}
              onChange={(event) =>
                choose(event.target.checked ? [...chosen, option.id] : chosen.filter((id) => id !== option.id))
              }
              className="size-4 accent-primary"
            />
            <span>{option.text}</span>
          </label>
        ))}
      </fieldset>
      <Button type="submit" size="lg" className="self-start" disabled={!canSubmit}>
        Submit answer
      </Button>
    </form>
  )
}

function Feedback({ question, answer = [] }: { question: MultipleAnswerChoice; answer?: OptionIds }) {
  return (
    <ul className="flex flex-col gap-2" aria-label="Options">
      {question.options.map((option) => {
        const isCorrect = question.answer.includes(option.id)
        const isChosen = answer.includes(option.id)
        return (
          <li
            key={option.id}
            className={`flex flex-col gap-1 rounded-lg border p-3 ${isCorrect ? 'border-primary' : ''} ${isChosen && !isCorrect ? 'border-destructive' : ''}`}
          >
            <div className="flex flex-wrap items-center gap-2">
              <span className={isCorrect ? 'font-medium' : ''}>{option.text}</span>
              {isCorrect && <Badge>Correct answer</Badge>}
              {isChosen && <Badge variant={isCorrect ? 'secondary' : 'destructive'}>Your answer</Badge>}
            </div>
            {!isCorrect && option.explanation && (
              <p className="text-sm text-muted-foreground">{option.explanation}</p>
            )}
          </li>
        )
      })}
    </ul>
  )
}
