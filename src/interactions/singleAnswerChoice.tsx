import { useState } from 'react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import type { SingleAnswerChoice } from '@/content/questions'
import type { AnsweringProps, InteractionType } from './interactionType'

/** The id of the option the learner chose. */
type OptionId = string

/** Single-answer choice: one option is correct, and the Question is one Part. */
export const singleAnswerChoice: InteractionType<SingleAnswerChoice, OptionId> = {
  Answering,
  Feedback,
  // Any option the learner chose is a whole answer.
  isComplete: () => true,
  parts: () => 1,
  score: (question, answer) => (answer === question.answer ? 1 : 0),
}

function Answering({ question, initialAnswer, onChange, onSubmit }: AnsweringProps<SingleAnswerChoice, OptionId>) {
  const [chosen, setChosen] = useState(initialAnswer)

  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={(event) => {
        event.preventDefault()
        if (chosen !== undefined) onSubmit(chosen)
      }}
    >
      <fieldset className="flex flex-col gap-2">
        <legend className="sr-only">Options</legend>
        {question.options.map((option) => (
          <label
            key={option.id}
            className="flex cursor-pointer items-center gap-3 rounded-lg border p-3 transition-colors hover:bg-muted/50 has-checked:border-primary has-checked:bg-muted"
          >
            <input
              type="radio"
              name={question.id}
              value={option.id}
              checked={chosen === option.id}
              onChange={() => {
                setChosen(option.id)
                onChange?.(option.id, true)
              }}
              className="size-4 accent-primary"
            />
            <span>{option.text}</span>
          </label>
        ))}
      </fieldset>
      <Button type="submit" size="lg" className="self-start" disabled={chosen === undefined}>
        Submit answer
      </Button>
    </form>
  )
}

function Feedback({ question, answer }: { question: SingleAnswerChoice; answer?: OptionId }) {
  return (
    <ul className="flex flex-col gap-2" aria-label="Options">
      {question.options.map((option) => {
        const isCorrect = option.id === question.answer
        const isChosen = option.id === answer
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
