import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardTitle } from '@/components/ui/card'
import type { ResumableMockExam } from '@/mockExam/mockExam'
import { clock } from '@/mockExam/stopwatch'

/** What a link to a Mock Exam can pass with it. */
export interface MockExamLinkState {
  /** The session ID of the unfinished Mock Exam to continue at once, instead of offering it first. */
  resume?: string
}

/** Offers the learner their unfinished Mock Exam, to resume or discard. */
export function UnfinishedMockExamCard({
  unfinished: { exam, questions, progress },
  onResume,
  onDiscard,
}: {
  unfinished: ResumableMockExam
  onResume: () => void
  onDiscard: () => void
}) {
  return (
    <section aria-labelledby="unfinished-mock-exam">
      <Card>
        <CardContent className="flex flex-col gap-3">
          <div className="flex flex-col gap-1">
            <CardTitle id="unfinished-mock-exam">Unfinished Mock Exam</CardTitle>
            <CardDescription>
              {exam.name}. Question {progress.position + 1} of {questions.length}, with{' '}
              {clock(exam.timeLimitMinutes * 60_000 - progress.timeUsed)} left.
            </CardDescription>
          </div>
          <div className="flex gap-2">
            <Button onClick={onResume}>Resume</Button>
            <Button variant="outline" onClick={onDiscard}>
              Discard
            </Button>
          </div>
        </CardContent>
      </Card>
    </section>
  )
}
