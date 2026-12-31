import { useId, useState } from 'react'
import type { PerformanceBasedQuestion, Task } from '@/content/questions'
import type { InteractionType } from './interactionType'
import { interactionTypes } from './interactionTypes'

/** The learner's answer to each Task, by Task id, in the form the Task's Interaction Type captures it. */
type TaskAnswers = Record<string, unknown>

/** A Performance-Based Question: its Tasks in turn, with the Parts of them all. */
export const performanceBased: InteractionType<PerformanceBasedQuestion, TaskAnswers> = {
  Answering,
  Feedback,
  parts: (question) => sum(question.tasks.map((task) => interactionTypeOf(task).parts(task))),
  score: (question, answer) => sum(question.tasks.map((task) => interactionTypeOf(task).score(task, answer[task.id]))),
}

function interactionTypeOf(task: Task) {
  return interactionTypes[task.type] as InteractionType<Task, unknown>
}

function sum(numbers: number[]) {
  return numbers.reduce((total, number) => total + number, 0)
}

/** Shows one Task at a time. The whole Question is submitted with its last Task. */
function Answering({
  question,
  onSubmit,
}: {
  question: PerformanceBasedQuestion
  onSubmit: (answer: TaskAnswers) => void
}) {
  const [position, setPosition] = useState(0)
  const [answers, setAnswers] = useState<TaskAnswers>({})

  const task = question.tasks[position]!
  const { Answering: TaskAnswering } = interactionTypeOf(task)

  function submit(answer: unknown) {
    const updated = { ...answers, [task.id]: answer }
    if (position + 1 === question.tasks.length) return onSubmit(updated)
    setAnswers(updated)
    setPosition(position + 1)
  }

  return (
    <section aria-label="Task" className="flex flex-col gap-4 border-t pt-4">
      <div className="flex flex-col gap-1">
        <p className="text-sm text-muted-foreground">
          Task {position + 1} of {question.tasks.length}
        </p>
        <p className="font-medium">{task.prompt}</p>
      </div>
      {/* A new Task starts with a clean answer form. */}
      <TaskAnswering key={task.id} question={task} onSubmit={submit} />
    </section>
  )
}

/** Each Task with its Points, and the answer given against the answer key. */
function Feedback({ question, answer }: { question: PerformanceBasedQuestion; answer: TaskAnswers }) {
  const headingId = useId()

  return (
    <ol className="flex flex-col gap-4" aria-label="Tasks">
      {question.tasks.map((task, position) => {
        const { Feedback: TaskFeedback, parts, score } = interactionTypeOf(task)
        const available = parts(task)
        return (
          <li key={task.id}>
            <section aria-labelledby={`${headingId}-${position}`} className="flex flex-col gap-2 border-t pt-4">
              <h2 id={`${headingId}-${position}`} className="font-medium">
                Task {position + 1}: {task.prompt}
              </h2>
              <p className="text-sm tabular-nums">
                {score(task, answer[task.id])} of {available} Point{available === 1 ? '' : 's'}
              </p>
              <TaskFeedback question={task} answer={answer[task.id]} />
            </section>
          </li>
        )
      })}
    </ol>
  )
}
