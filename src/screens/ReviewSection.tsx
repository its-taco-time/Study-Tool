import { Link } from 'react-router'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import type { Certification, Exam } from '@/content/library'
import { WHOLE_EXAM } from '@/practice/practiceScope'
import { attemptsOn, weakSpots } from '@/progress/progress'
import { missedQuestions } from '@/review/missedQuestions'
import type { Attempt } from '@/storage/learnerStore'
import { countText } from './countText'
import { paths } from './paths'
import type { PracticeLinkState } from './PracticeScreen'
import { percent } from './percent'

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
  const ofExam = attemptsOn(exam, attempts)
  // A new learner has nothing to review.
  if (ofExam.length === 0) return null

  const missed = missedQuestions(ofExam)
  const waiting = missed.filter((question) => question.daysLeft > 0)
  // The rest are due, and are what a mistake review serves.
  const due = missed.length - waiting.length
  const weak = weakSpots(exam, ofExam)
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
                <Link to={paths.practice(certification, exam, { ...WHOLE_EXAM, review: true })} state={returnHere}>
                  Review {countText(due, 'missed Question')}
                </Link>
              </Button>
            )}
            {waiting.length > 0 && (
              <p className="text-sm text-muted-foreground">
                {countText(waiting.length, 'missed Question')} {waiting.length === 1 ? 'comes' : 'come'} back later. The
                next is due in {countText(Math.min(...waiting.map((question) => question.daysLeft)), 'day')}.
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
                      ...WHOLE_EXAM,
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
