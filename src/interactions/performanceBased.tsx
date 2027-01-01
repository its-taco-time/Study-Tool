import { useId, useState } from 'react'
import { Button } from '@/components/ui/button'
import type { PerformanceBasedQuestion, Task } from '@/content/questions'
import { pointsText } from '@/scoring/points'
import { isRecord } from '@/content/shapes'
import type { AnsweringProps, InteractionType } from './interactionType'
import { interactionTypes } from './interactionTypes'

/** The learner's answer to each Task, by Task id, in the form the Task's Interaction Type captures it. */
type TaskAnswers = Record<string, unknown>

/** A Performance-Based Question: its Tasks in turn, with the Parts of them all. */
export const performanceBased: InteractionType<PerformanceBasedQuestion, TaskAnswers> = {
  Answering,
  Feedback,
  // A Task added or removed since is no problem, but the others must still take the answer they were given.
  fits: (question, answer) => {
    if (!isRecord(answer)) return false
    const answered = question.tasks.filter((task) => task.id in answer)
    return answered.length > 0 && answered.every((task) => interactionTypeOf(task).fits(task, answer[task.id]))
  },
  isComplete: (question, answer) => question.tasks.every((task) => isTaskComplete(task, answer)),
  parts: (question) => sum(question.tasks.map((task) => interactionTypeOf(task).parts(task))),
  score: (question, answer) => sum(question.tasks.map((task) => taskScore(task, answer))),
}

function isTaskComplete(task: Task, answers: TaskAnswers) {
  return task.id in answers && interactionTypeOf(task).isComplete(task, answers[task.id])
}

/** A Task with no answer earns nothing. An older Attempt has none for a Task added to the Question since. */
function taskScore(task: Task, answers: TaskAnswers) {
  return task.id in answers ? interactionTypeOf(task).score(task, answers[task.id]) : 0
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
  initialAnswer,
  onChange,
  onSubmit,
}: AnsweringProps<PerformanceBasedQuestion, TaskAnswers>) {
  const { tasks } = question
  const [answers, setAnswers] = useState<TaskAnswers>(initialAnswer ?? {})
  /** Starts at the first Task that still needs an answer, or at the first of all if none does. */
  const [position, setPosition] = useState(() =>
    Math.max(
      0,
      tasks.findIndex((task) => !isTaskComplete(task, answers)),
    ),
  )

  const task = tasks[position]!
  const { Answering: TaskAnswering } = interactionTypeOf(task)

  function keep(updated: TaskAnswers) {
    setAnswers(updated)
    onChange?.(updated, performanceBased.isComplete(question, updated))
  }

  function submitTask(answer: unknown) {
    const updated = { ...answers, [task.id]: answer }
    if (position + 1 === tasks.length) return onSubmit(updated)
    keep(updated)
    setPosition(position + 1)
  }

  return (
    <section aria-label="Task" className="flex flex-col gap-4 border-t pt-4">
      <div className="flex flex-col gap-1">
        <p className="text-sm text-muted-foreground">
          Task {position + 1} of {tasks.length}
        </p>
        <p className="font-medium">{task.prompt}</p>
      </div>
      <TaskAnswering
        // Each Task has its own answer form, which starts with what the learner gave before.
        key={task.id}
        question={task}
        initialAnswer={answers[task.id]}
        onChange={(answer) => keep({ ...answers, [task.id]: answer })}
        onSubmit={submitTask}
      />
      {position > 0 && (
        <Button variant="outline" size="lg" className="self-start" onClick={() => setPosition(position - 1)}>
          Previous Task
        </Button>
      )}
    </section>
  )
}

/** Each Task with its Points, and the answer given against the answer key. Without an answer, only the answer key. */
function Feedback({ question, answer }: { question: PerformanceBasedQuestion; answer?: TaskAnswers }) {
  const headingId = useId()

  return (
    <ol className="flex flex-col gap-4" aria-label="Tasks">
      {question.tasks.map((task, position) => {
        const { Feedback: TaskFeedback, parts } = interactionTypeOf(task)
        return (
          <li key={task.id}>
            <section aria-labelledby={`${headingId}-${position}`} className="flex flex-col gap-2 border-t pt-4">
              <h2 id={`${headingId}-${position}`} className="font-medium">
                Task {position + 1}: {task.prompt}
              </h2>
              {answer && (
                <p className="text-sm tabular-nums">
                  {pointsText({ pointsEarned: taskScore(task, answer), pointsAvailable: parts(task) })}
                </p>
              )}
              {answer && !(task.id in answer) && (
                <p className="text-sm text-muted-foreground">You did not answer this Task.</p>
              )}
              <TaskFeedback question={task} answer={answer?.[task.id]} />
            </section>
          </li>
        )
      })}
    </ol>
  )
}
