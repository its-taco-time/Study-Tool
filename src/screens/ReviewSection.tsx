import { Link } from 'react-router'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import type { Certification, Exam } from '@/content/library'
import { itemsInScope, practiceItems } from '@/practice/practiceScope'
import { weakSpots } from '@/progress/progress'
import { missedQuestions } from '@/review/missedQuestions'
import type { Attempt } from '@/storage/learnerStore'
import { paths } from './paths'
import type { PracticeLinkState } from './PracticeScreen'
import { percent } from './ProgressSummary'

/** Practice on what went wrong: the missed Questions that are due, and the Exam's weak spots. */
export function ReviewSection({
  certification,
  exam,
  attempts,
}: {
  certification: Certification
  exam: Exam
  attempts: Attempt[]
}) {
  const inExam = new Set(itemsInScope(exam, { domains: [], objectives: [] }).map((item) => item.question.id))
  // A new learner has nothing to review.
  if (!attempts.some((attempt) => inExam.has(attempt.questionId))) return null

  const missed = missedQuestions(attempts).filter((question) => inExam.has(question.questionId))
  // Counted as the session picks them, so the button never promises more or fewer.
  const due = practiceItems(exam, { domains: [], objectives: [], review: true }, attempts).length
  const waiting = missed.filter((question) => question.daysLeft > 0)
  const weak = weakSpots(exam, attempts)
  const returnHere: PracticeLinkState = { returnTo: paths.exam(certification, exam) }

  return (
    <section aria-labelledby="review-heading" className="flex flex-col gap-3">
      <h2 id="review-heading" className="font-heading text-lg font-medium">
        Review
      </h2>
      <Card>
        <CardContent className="flex flex-col gap-4">
          <div className="flex flex-col items-start gap-2">
            {due > 0 && (
              <Button asChild>
                <Link
                  to={paths.practice(certification, exam, { domains: [], objectives: [], review: true })}
                  state={returnHere}
                >
                  Review {missedText(due)}
                </Link>
              </Button>
            )}
            {waiting.length > 0 && (
              <p className="text-sm text-muted-foreground">
                {missedText(waiting.length)} {waiting.length === 1 ? 'comes' : 'come'} back later. The next is due in{' '}
                {days(Math.min(...waiting.map((question) => question.daysLeft)))}.
              </p>
            )}
            {missed.length === 0 && <p className="text-sm text-muted-foreground">No missed Questions to review.</p>}
          </div>

          <div className="flex flex-col items-start gap-2 border-t pt-4">
            {weak.length === 0 ? (
              <p className="text-sm text-muted-foreground">No weak spots in the Objectives you have practised.</p>
            ) : (
              <>
                <ul className="flex flex-col gap-1 text-sm" aria-label="Weak spots">
                  {weak.map(({ objective, mastery }) => (
                    <li key={objective.number}>
                      {objective.number} {objective.text}: Mastery {percent(mastery)}
                    </li>
                  ))}
                </ul>
                <Button asChild variant="outline">
                  <Link
                    to={paths.practice(certification, exam, {
                      domains: [],
                      objectives: weak.map(({ objective }) => objective.number),
                    })}
                    state={returnHere}
                  >
                    Practise weak spots
                  </Link>
                </Button>
              </>
            )}
          </div>
        </CardContent>
      </Card>
    </section>
  )
}

function missedText(count: number) {
  return `${count} missed Question${count === 1 ? '' : 's'}`
}

function days(count: number) {
  return `${count} day${count === 1 ? '' : 's'}`
}
