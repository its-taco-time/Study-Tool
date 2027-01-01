import { useEffect, useRef, useState } from 'react'
import { cn } from 'cn'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import type { SimulatedTerminal, TerminalGoal } from '@/content/questions'
import { isListOfStrings } from '@/content/shapes'
import { commandFor, outputFor } from '@/content/terminalScript'
import type { AnsweringProps, InteractionType } from './interactionType'

/** Every line the learner ran, as typed, in order. */
type CommandLines = string[]

/** Simulated terminal: commands typed against a script, with one Part per goal in the answer key. */
export const simulatedTerminal: InteractionType<SimulatedTerminal, CommandLines> = {
  Answering,
  Feedback,
  fits: (_, answer) => isListOfStrings(answer),
  isComplete,
  parts: (question) => question.answer.length,
  score: (question, answer) =>
    question.answer.filter((goal) => lineReaching(question, goal, answer) !== undefined).length,
}

/** One command is enough to submit. Asking for more would tell the learner that a goal is still open. */
function isComplete(_: SimulatedTerminal, answer: CommandLines) {
  return answer.length > 0
}

/** The first line the learner ran that reaches the goal. */
function lineReaching(question: SimulatedTerminal, goal: TerminalGoal, lines: CommandLines) {
  return lines.find((line) => {
    const command = commandFor(question, line)
    return command !== undefined && goal.commands.includes(command.id)
  })
}

const SCREEN = 'rounded-lg border bg-neutral-950 font-mono text-xs text-neutral-100 sm:text-sm'

function Answering({ question, initialAnswer, onChange, onSubmit }: AnsweringProps<SimulatedTerminal, CommandLines>) {
  const [lines, setLines] = useState<CommandLines>(initialAnswer ?? [])
  const [typed, setTyped] = useState('')
  /** A command typed but not run would be lost by submitting. */
  const isTyping = typed.trim() !== ''
  const canSubmit = isComplete(question, lines) && !isTyping

  const log = useRef<HTMLDivElement>(null)
  const input = useRef<HTMLInputElement>(null)

  // As in a real terminal, the newest output is in view.
  useEffect(() => {
    if (log.current) log.current.scrollTop = log.current.scrollHeight
  }, [lines])

  function run() {
    // The Run button takes focus, which would close a phone's keyboard between commands.
    input.current?.focus()
    if (!isTyping) return
    const next = [...lines, typed]
    setLines(next)
    setTyped('')
    onChange?.(next, isComplete(question, next))
  }

  return (
    <div className="flex flex-col gap-4">
      <p className="text-sm text-muted-foreground">
        Type a command and press Enter to run it. Run as many as you need, then submit your answer.
      </p>
      <div className={cn(SCREEN, 'focus-within:ring-3 focus-within:ring-ring/50')}>
        <div
          ref={log}
          role="log"
          aria-label="Terminal"
          // Long output scrolls, so the keyboard must be able to reach it.
          // oxlint-disable-next-line jsx-a11y/no-noninteractive-tabindex
          tabIndex={0}
          className="max-h-80 overflow-auto p-3 pb-0"
        >
          <Transcript question={question} lines={lines} />
        </div>
        <form
          className="flex items-center p-3"
          onSubmit={(event) => {
            event.preventDefault()
            run()
          }}
        >
          <span aria-hidden className="shrink-0 whitespace-pre">
            {question.shellPrompt}
          </span>
          <input
            ref={input}
            aria-label="Command"
            value={typed}
            onChange={(event) => setTyped(event.target.value)}
            // A phone's keyboard must not change what is typed.
            autoCapitalize="none"
            autoComplete="off"
            autoCorrect="off"
            spellCheck={false}
            enterKeyHint="go"
            className="min-w-0 flex-1 bg-transparent py-1 outline-none"
          />
          <Button type="submit" variant="secondary" size="sm" className="ml-2 font-sans">
            Run
          </Button>
        </form>
      </div>
      {isTyping && lines.length > 0 && (
        <p className="text-sm text-muted-foreground">Run or delete the command you typed before you submit.</p>
      )}
      <Button size="lg" className="self-start" disabled={!canSubmit} onClick={() => onSubmit(lines)}>
        Submit answer
      </Button>
    </div>
  )
}

/** Each line the learner ran, with what the terminal printed. */
function Transcript({ question, lines }: { question: SimulatedTerminal; lines: CommandLines }) {
  return lines.map((line, index) => (
    // Lines are only ever added at the end, so the index is a stable key. Wide output wraps on a
    // phone, so that no value is out of view. On a larger screen it keeps its columns, and scrolls.
    <pre key={index} className="mb-3 font-mono wrap-anywhere whitespace-pre-wrap sm:w-max sm:whitespace-pre">
      {`${question.shellPrompt}${line}\n${outputFor(question, line)}`}
    </pre>
  ))
}

function Feedback({ question, answer }: { question: SimulatedTerminal; answer?: CommandLines }) {
  return (
    <div className="flex flex-col gap-4">
      <ul className="flex flex-col gap-2" aria-label="Required commands">
        {question.answer.map((goal) => {
          const line = lineReaching(question, goal, answer ?? [])
          const isCorrect = line !== undefined
          return (
            <li
              key={goal.id}
              className={cn(
                'flex flex-col gap-1 rounded-lg border p-3',
                isCorrect ? 'border-primary' : 'border-destructive',
              )}
            >
              <span className="font-medium">{goal.text}</span>
              {isCorrect ? (
                <div className="flex flex-wrap items-center gap-2">
                  <span>
                    Your command: <Code>{line}</Code>
                  </span>
                  <Badge>Correct command</Badge>
                </div>
              ) : (
                <>
                  {answer && <span className="text-destructive">You did not run a command that does this.</span>}
                  <span>
                    Correct command:{' '}
                    {goal.commands.map((id, index) => (
                      <span key={id}>
                        {index > 0 && ' or '}
                        <Code>{question.commands.find((command) => command.id === id)?.accepts[0]}</Code>
                      </span>
                    ))}
                  </span>
                </>
              )}
            </li>
          )
        })}
      </ul>
      {answer && (
        // oxlint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- as above, it scrolls
        <section aria-label="Your terminal" tabIndex={0} className={cn(SCREEN, 'max-h-80 overflow-auto p-3 pb-0')}>
          <Transcript question={question} lines={answer} />
        </section>
      )}
    </div>
  )
}

function Code({ children }: { children: React.ReactNode }) {
  return <code className="font-mono text-sm break-words">{children}</code>
}
