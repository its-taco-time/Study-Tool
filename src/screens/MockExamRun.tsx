import { Fragment, useEffect, useRef } from 'react'
import { FlagIcon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import type { Question } from '@/content/questions'
import { interactionTypeFor } from '@/interactions'
import { clock } from '@/mockExam/stopwatch'
import { type MockExamRunOptions, useMockExamRun } from '@/mockExam/useMockExamRun'

/** The Questions in any order, with no feedback, against the clock. A review screen comes before submitting. */
export function MockExamRun(options: MockExamRunOptions) {
  const { questions } = options
  const {
    position,
    reviewing,
    timeLeft,
    answerTo,
    isAnswered,
    isMarked,
    keep,
    submitAnswer,
    toggleMark,
    goTo,
    review,
    submit,
  } = useMockExamRun(options)

  // The control that changed the view is often gone or far down the page, so focus and scroll go back to the top.
  const heading = useRef<HTMLHeadingElement>(null)
  useEffect(() => heading.current?.focus(), [position, reviewing])

  const question = questions[position]!
  const { Answering } = interactionTypeFor(question)

  return (
    <Card>
      <CardContent className="flex flex-col gap-4">
        <div className="flex items-center justify-between gap-4 text-sm text-muted-foreground">
          <h2 ref={heading} tabIndex={-1} className="outline-none">
            {reviewing ? 'Review' : `Question ${position + 1} of ${questions.length}`}
          </h2>
          <p role="timer" aria-label="Time left" className="font-medium tabular-nums text-foreground">
            {clock(timeLeft)}
          </p>
        </div>
        {reviewing ? (
          // The keys keep one view's buttons from turning into the other's under a double click.
          <Fragment key="review">
            <ReviewList
              title="Unanswered"
              none="You answered every Question."
              questions={questions}
              includes={(each) => !isAnswered(each)}
              onOpen={goTo}
            />
            <ReviewList
              title="Marked for Review"
              none="No Questions are Marked for Review."
              questions={questions}
              includes={isMarked}
              onOpen={goTo}
            />
            <div className="flex flex-wrap gap-2 border-t pt-4">
              <Button size="lg" onClick={submit}>
                Submit Mock Exam
              </Button>
              <Button variant="outline" size="lg" onClick={() => goTo(position)}>
                Back to Question {position + 1}
              </Button>
            </div>
          </Fragment>
        ) : (
          <Fragment key="question">
            <p className="font-medium">{question.prompt}</p>
            <Answering
              // Each Question has its own answer form, which starts with what the learner gave before.
              key={question.id}
              question={question}
              initialAnswer={answerTo(question)?.answer}
              onChange={(answer, complete) => keep(question, answer, complete)}
              onSubmit={(answer) => submitAnswer(question, answer)}
            />
            <div className="flex flex-wrap gap-2 border-t pt-4">
              <Button variant="outline" size="lg" disabled={position === 0} onClick={() => goTo(position - 1)}>
                Previous
              </Button>
              <Button
                variant="outline"
                size="lg"
                disabled={position + 1 === questions.length}
                onClick={() => goTo(position + 1)}
              >
                Next
              </Button>
              <Button
                variant="outline"
                size="lg"
                className="aria-pressed:border-primary aria-pressed:bg-muted"
                aria-pressed={isMarked(question)}
                onClick={() => toggleMark(question)}
              >
                <FlagIcon className={isMarked(question) ? 'fill-current' : ''} />
                Mark for Review
              </Button>
              <Button variant="outline" size="lg" onClick={review}>
                Review answers
              </Button>
            </div>
          </Fragment>
        )}
        <QuestionNavigation
          questions={questions}
          current={reviewing ? undefined : position}
          isAnswered={isAnswered}
          isMarked={isMarked}
          onOpen={goTo}
        />
      </CardContent>
    </Card>
  )
}

/** Every Question by number, showing which are answered and which are Marked for Review. Each one opens. */
function QuestionNavigation({
  questions,
  current,
  isAnswered,
  isMarked,
  onOpen,
}: {
  questions: Question[]
  /** The position of the Question on screen, if there is one. */
  current: number | undefined
  isAnswered: (question: Question) => boolean
  isMarked: (question: Question) => boolean
  onOpen: (position: number) => void
}) {
  return (
    <nav aria-label="Questions" className="grid grid-cols-[repeat(auto-fill,minmax(2.75rem,1fr))] gap-2">
      {questions.map((question, position) => {
        const answered = isAnswered(question)
        const marked = isMarked(question)
        return (
          <Button
            key={question.id}
            variant={answered ? 'secondary' : 'outline'}
            size="lg"
            className="tabular-nums aria-[current]:border-primary"
            aria-label={`Question ${position + 1}, ${answered ? 'answered' : 'unanswered'}${marked ? ', Marked for Review' : ''}`}
            aria-current={position === current ? 'step' : undefined}
            onClick={() => onOpen(position)}
          >
            {position + 1}
            {marked && <FlagIcon className="size-3 fill-current" />}
          </Button>
        )
      })}
    </nav>
  )
}

/** The Questions that `includes` picks, by their number in the Mock Exam. Each one opens. */
function ReviewList({
  title,
  none,
  questions,
  includes,
  onOpen,
}: {
  title: string
  /** What to say when there are no such Questions. */
  none: string
  questions: Question[]
  includes: (question: Question) => boolean
  onOpen: (position: number) => void
}) {
  const listed = questions.flatMap((question, position) => (includes(question) ? [{ question, position }] : []))

  return (
    <section aria-label={title} className="flex flex-col gap-2">
      <h2 className="font-heading font-medium">
        {title} ({listed.length})
      </h2>
      {listed.length === 0 && <p className="text-sm text-muted-foreground">{none}</p>}
      <ul className="flex flex-col gap-1">
        {listed.map(({ question, position }) => (
          <li key={question.id}>
            <Button
              variant="outline"
              className="h-auto min-h-9 w-full justify-start gap-2 py-1.5 text-left whitespace-normal"
              onClick={() => onOpen(position)}
            >
              <span className="tabular-nums">{position + 1}.</span>
              <span className="line-clamp-2">{question.prompt}</span>
            </Button>
          </li>
        ))}
      </ul>
    </section>
  )
}
