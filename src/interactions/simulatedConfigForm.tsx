import { useId, useState } from 'react'
import { cn } from 'cn'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { initialValue, isCorrect, type FieldValue } from '@/content/configSettings'
import type { ConfigField, SimulatedConfigForm } from '@/content/questions'
import { isRecord } from '@/content/shapes'
import type { AnsweringProps, InteractionType } from './interactionType'

/** What every field on the form holds, by field id. */
type FieldValues = Record<string, FieldValue>

/** Simulated config form: a settings screen, with one Part per scored field. */
export const simulatedConfigForm: InteractionType<SimulatedConfigForm, FieldValues> = {
  Answering,
  Feedback,
  // A field added or removed since is no problem, but the others must still take what they were given.
  fits: (question, answer) => {
    if (!isRecord(answer)) return false
    const given = question.fields.filter((field) => field.id in answer)
    return given.length > 0 && given.every((field) => canHold(field, answer[field.id]))
  },
  // Like a real settings screen, the form can be saved at any time, even with fields left empty.
  isComplete: () => true,
  parts: (question) => question.answer.length,
  score: (question, answer) => question.answer.filter((setting) => isCorrect(setting, answer[setting.field])).length,
}

function canHold(field: ConfigField, value: unknown) {
  if (field.type === 'toggle') return typeof value === 'boolean'
  if (field.type === 'text') return typeof value === 'string'
  // A dropdown holds empty text until the learner picks an option.
  return value === '' || field.options.some((option) => option.id === value)
}

function Answering({ question, initialAnswer, onChange, onSubmit }: AnsweringProps<SimulatedConfigForm, FieldValues>) {
  const titleId = useId()
  const [values, setValues] = useState<FieldValues>(() => ({
    ...Object.fromEntries(question.fields.map((field) => [field.id, initialValue(field)])),
    ...initialAnswer,
  }))

  function change(fieldId: string, value: FieldValue) {
    const next = { ...values, [fieldId]: value }
    setValues(next)
    onChange?.(next, true)
  }

  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={(event) => {
        event.preventDefault()
        onSubmit(values)
      }}
    >
      {/* The group only listens for keys pressed in its fields. */}
      {/* oxlint-disable-next-line jsx-a11y/no-noninteractive-element-interactions */}
      <div
        role="group"
        aria-labelledby={titleId}
        className="overflow-hidden rounded-lg border"
        // Enter in a field, or a phone keyboard's "Go", would submit the form with other settings still to change.
        onKeyDown={(event) => {
          if (event.key === 'Enter' && event.target instanceof HTMLInputElement) event.preventDefault()
        }}
      >
        <p id={titleId} className="border-b bg-muted px-4 py-3 font-medium">
          {question.title}
        </p>
        <div className="flex flex-col divide-y">
          {question.fields.map((field) => (
            <FieldRow
              key={field.id}
              field={field}
              value={values[field.id]!}
              onChange={(value) => change(field.id, value)}
            />
          ))}
        </div>
      </div>
      <Button type="submit" size="lg" className="self-start">
        Submit answer
      </Button>
    </form>
  )
}

/** The text size stops a phone from zooming in on the field. */
const CONTROL_CLASS =
  'h-10 w-full min-w-0 rounded-lg border border-input bg-background px-3 text-base outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 sm:w-64'

function FieldRow({
  field,
  value,
  onChange,
}: {
  field: ConfigField
  value: FieldValue
  onChange: (value: FieldValue) => void
}) {
  const controlId = useId()
  return (
    <div
      className={cn(
        'flex gap-2 px-4 py-3',
        field.type === 'toggle'
          ? 'items-center justify-between'
          : 'flex-col sm:flex-row sm:items-center sm:justify-between',
      )}
    >
      <label htmlFor={controlId} className="min-w-0 wrap-break-word">
        {field.label}
      </label>
      <FieldControl id={controlId} field={field} value={value} onChange={onChange} />
    </div>
  )
}

function FieldControl({
  id,
  field,
  value,
  onChange,
}: {
  id: string
  field: ConfigField
  value: FieldValue
  onChange: (value: FieldValue) => void
}) {
  switch (field.type) {
    case 'text':
      return (
        <input
          id={id}
          type="text"
          value={String(value)}
          onChange={(event) => onChange(event.target.value)}
          // The text is marked exactly, so the keyboard must not change it.
          autoCapitalize="none"
          autoComplete="off"
          autoCorrect="off"
          spellCheck={false}
          className={CONTROL_CLASS}
        />
      )
    case 'dropdown':
      return (
        <select
          id={id}
          value={String(value)}
          onChange={(event) => onChange(event.target.value)}
          // Browsers indent a dropdown's text a little, so this lines it up with typed text.
          className={cn(CONTROL_CLASS, 'px-2')}
        >
          {field.initial === undefined && (
            <option value="" disabled>
              Select…
            </option>
          )}
          {field.options.map((option) => (
            <option key={option.id} value={option.id}>
              {option.text}
            </option>
          ))}
        </select>
      )
    case 'toggle':
      return (
        <input
          id={id}
          type="checkbox"
          // A checkbox gives its own checked state to screen readers.
          // oxlint-disable-next-line jsx-a11y/role-has-required-aria-props
          role="switch"
          checked={value === true}
          onChange={(event) => onChange(event.target.checked)}
          className="relative h-6 w-10 shrink-0 cursor-pointer appearance-none rounded-full bg-muted-foreground/60 transition-colors outline-none before:absolute before:top-0.5 before:left-0.5 before:size-5 before:rounded-full before:bg-background before:transition-transform checked:bg-primary checked:before:translate-x-4 focus-visible:ring-3 focus-visible:ring-ring/50"
        />
      )
  }
}

/** A field's value in words. */
function valueText(field: ConfigField, value: FieldValue | undefined) {
  // An older Attempt holds nothing for a field added to the form since.
  if (value === undefined) return 'Nothing'
  if (field.type === 'toggle') return value === true ? 'On' : 'Off'
  const text =
    field.type === 'dropdown' ? field.options.find((option) => option.id === value)?.text : String(value).trim()
  return text || 'Nothing'
}

/** The scored settings only: the others earn no Points, so there is nothing to say about them. */
function Feedback({ question, answer }: { question: SimulatedConfigForm; answer?: FieldValues }) {
  return (
    <ul className="flex flex-col gap-2" aria-label="Settings">
      {question.fields.map((field) => {
        const setting = question.answer.find((setting) => setting.field === field.id)
        if (!setting) return null
        const given = answer?.[field.id]
        const correct = isCorrect(setting, given)
        return (
          <li
            key={field.id}
            className={cn(
              'flex flex-col gap-1 rounded-lg border p-3 wrap-break-word',
              correct ? 'border-primary' : 'border-destructive',
            )}
          >
            <span className="font-medium">{field.label}</span>
            {correct ? (
              <div className="flex flex-wrap items-center gap-2">
                <span className="min-w-0">{valueText(field, given)}</span>
                <Badge>Correct setting</Badge>
              </div>
            ) : (
              <>
                {answer && <span className="text-destructive">{`Your answer: ${valueText(field, given)}`}</span>}
                <span>{`Correct answer: ${valueText(field, setting.value)}`}</span>
              </>
            )}
          </li>
        )
      })}
    </ul>
  )
}
