import { useState } from 'react'
import { Link } from 'react-router'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { type Exam, findQuestion } from '@/content/library'
import { answerFits, scoreAnswer } from '@/interactions'
import { mockExamResult, mockExamResultByDomain, percentage } from '@/mockExam/mockExam'
import { pointsText } from '@/scoring/points'
import type { ScoredQuestion } from '@/storage/learnerStore'
import { QuestionFeedback } from './QuestionFeedback'

interface MockExamOutcomeProps {
  exam: Exam
  /** Every Question of the Mock Exam, in the order asked. */
  questions: ScoredQuestion[]
  timedOut: boolean
  /** The Mock Exam drew from the harder Questions only. */
  harderOnly?: boolean
  /** The result and its Attempts could not be recorded. */
  saveFailed?: boolean
  /** Where "Done" leads. */
  doneTo: string
}

/** A finished Mock Exam: its result, the result by Domain, then every Question to review. */
export function MockExamOutcome(props: MockExamOutcomeProps) {
  return (
    <>
      <MockExamSummary {...props} />
      <DomainBreakdown exam={props.exam} questions={props.questions} />
      <QuestionReview exam={props.exam} questions={props.questions} />
    </>
  )
}

/** The result: the percentage of Points, the estimated scaled score and pass or fail. */
function MockExamSummary({ exam, doneTo, questions, timedOut, harderOnly, saveFailed }: MockExamOutcomeProps) {
  const { pointsEarned, pointsAvailable, unanswered, scaledScore, passed } = mockExamResult(exam, questions)

  return (
    <Card>
      <CardContent>
        <section aria-labelledby="mock-exam-result" className="flex flex-col gap-4">
          <h2 id="mock-exam-result" className="font-heading text-lg font-medium">
            Mock Exam result
          </h2>
          {harderOnly && <p>Harder Questions only.</p>}
          {timedOut && <p>Time ran out, so the Mock Exam was submitted for you.</p>}
          <div className="flex items-center gap-3">
            <Badge variant={passed ? 'default' : 'destructive'} className="h-6 px-3 text-sm">
              {passed ? 'Pass' : 'Fail'}
            </Badge>
            <span className="text-2xl font-medium tabular-nums">{percentage(pointsEarned, pointsAvailable)}</span>
            <span className="text-sm text-muted-foreground tabular-nums">
              {pointsText({ pointsEarned, pointsAvailable })}
            </span>
          </div>
          <div className="flex flex-col gap-1">
            <p className="font-medium tabular-nums">Estimated score: {scaledScore}</p>
            <p className="text-sm text-muted-foreground">
              The pass mark is {exam.passMark}, on a scale of {exam.scale.min}–{exam.scale.max}. This score is only an
              estimate: the real Exam may turn Points into a score in another way.
            </p>
          </div>
          {unanswered > 0 && (
            <p className="text-sm">
              {unanswered === 1 ? '1 Question was' : `${unanswered} Questions were`} not answered. Unanswered Questions
              score zero here, but do not change your progress.
            </p>
          )}
          {saveFailed && (
            <p role="alert" className="text-sm text-destructive">
              This Mock Exam could not be saved on this device, so it does not count towards your progress or appear in
              your past results.
            </p>
          )}
          <Button asChild size="lg" className="self-start">
            <Link to={doneTo}>Done</Link>
          </Button>
        </section>
      </CardContent>
    </Card>
  )
}

function DomainBreakdown({ exam, questions }: Pick<MockExamOutcomeProps, 'exam' | 'questions'>) {
  return (
    <Card>
      <CardContent className="flex flex-col gap-4">
        <h2 id="mock-exam-domains" className="font-heading text-lg font-medium">
          By Domain
        </h2>
        <table className="w-full text-left text-sm tabular-nums" aria-labelledby="mock-exam-domains">
          <thead className="text-muted-foreground">
            <tr>
              <th scope="col" className="py-1 font-medium">
                Domain
              </th>
              <th scope="col" className="py-1 font-medium">
                Points
              </th>
              <th scope="col" className="py-1 text-right font-medium">
                Share
              </th>
            </tr>
          </thead>
          <tbody>
            {mockExamResultByDomain(exam, questions).map(({ domain, pointsEarned, pointsAvailable }) => (
              <tr key={domain.number} className="border-t">
                <th scope="row" className="py-2 pr-3 font-normal">
                  {domain.number} {domain.name}
                </th>
                <td className="py-2 pr-3 whitespace-nowrap">
                  {pointsEarned} of {pointsAvailable}
                </td>
                <td className="py-2 text-right">{percentage(pointsEarned, pointsAvailable)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </CardContent>
    </Card>
  )
}

/** Every Question in the order asked. Each opens to show the given answer, the correct answer and the explanation. */
function QuestionReview({ exam, questions }: Pick<MockExamOutcomeProps, 'exam' | 'questions'>) {
  return (
    <section className="flex flex-col gap-3">
      <h2 id="mock-exam-questions" className="font-heading text-lg font-medium">
        Questions
      </h2>
      <p className="text-sm text-muted-foreground">Open a Question to review it.</p>
      <ol className="flex flex-col gap-3" aria-labelledby="mock-exam-questions">
        {questions.map((scored, index) => (
          <li key={scored.questionId}>
            <ReviewedQuestion exam={exam} scored={scored} number={index + 1} />
          </li>
        ))}
      </ol>
    </section>
  )
}

function ReviewedQuestion({ exam, scored, number }: { exam: Exam; scored: ScoredQuestion; number: number }) {
  const found = findQuestion([exam], scored.questionId)
  /** Stays true once opened, so closing the Question does not lose a Report being written. */
  const [opened, setOpened] = useState(false)

  if (!found) {
    return (
      <Card size="sm">
        <CardContent>{number}. This Question is no longer in the Question Bank.</CardContent>
      </Card>
    )
  }

  // The Question Bank may have changed since an earlier Mock Exam was scored.
  const isReadable = !scored.answer || answerFits(found.question, scored.answer.value)
  const correctedSince =
    !isReadable ||
    (scored.answer !== undefined && pointsText(scoreAnswer(found.question, scored.answer.value)) !== pointsText(scored))

  return (
    <Card size="sm">
      <CardContent>
        <details onToggle={() => setOpened(true)}>
          <summary className="cursor-pointer">
            <span className="font-medium">{`${number}. ${found.question.prompt}`}</span>
            <span className="ml-2 text-sm whitespace-nowrap text-muted-foreground tabular-nums">
              {scored.answer ? pointsText(scored) : 'Not answered'}
            </span>
          </summary>
          {opened && (
            <div className="flex flex-col gap-4 pt-4">
              {correctedSince && (
                <p role="note" className="rounded-lg border p-3 text-sm">
                  This Question was corrected after this Mock Exam. It is shown as it is now, but your Points stay as
                  they were.
                  {!isReadable && ' Because of the change, your answer cannot be shown.'}
                </p>
              )}
              <QuestionFeedback question={found.question} objective={found.objective} scored={scored} />
            </div>
          )}
        </details>
      </CardContent>
    </Card>
  )
}
