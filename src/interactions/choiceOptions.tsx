import type { ReactNode } from 'react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import type { ChoiceOption, MultipleAnswerChoice, SingleAnswerChoice } from '@/content/questions'

/** The options of a choice Question as radio buttons or checkboxes, with a submit button. */
export function ChoiceForm({
  question,
  type,
  legend,
  isChosen,
  onChoose,
  canSubmit,
  onSubmit,
}: {
  question: SingleAnswerChoice | MultipleAnswerChoice
  type: 'radio' | 'checkbox'
  legend: ReactNode
  isChosen: (option: ChoiceOption) => boolean
  /** Called when the learner chooses an option, or clears a checkbox. */
  onChoose: (option: ChoiceOption, chosen: boolean) => void
  canSubmit: boolean
  onSubmit: () => void
}) {
  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={(event) => {
        event.preventDefault()
        if (canSubmit) onSubmit()
      }}
    >
      <fieldset className="flex flex-col gap-2">
        {legend}
        {question.options.map((option) => (
          <label
            key={option.id}
            className="flex cursor-pointer items-center gap-3 rounded-lg border p-3 transition-colors hover:bg-muted/50 has-checked:border-primary has-checked:bg-muted"
          >
            <input
              type={type}
              name={question.id}
              value={option.id}
              checked={isChosen(option)}
              onChange={(event) => onChoose(option, event.target.checked)}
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

/** Each option of a choice Question, with the correct and the chosen ones marked, and why each wrong one is wrong. */
export function ChoiceFeedback({
  options,
  correct,
  chosen,
}: {
  options: ChoiceOption[]
  /** The ids of the correct options. */
  correct: string[]
  /** The ids of the options the learner chose. */
  chosen: string[]
}) {
  return (
    <ul className="flex flex-col gap-2" aria-label="Options">
      {options.map((option) => {
        const isCorrect = correct.includes(option.id)
        const isChosen = chosen.includes(option.id)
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
