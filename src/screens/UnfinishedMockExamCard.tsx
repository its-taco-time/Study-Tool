import { useLocation, useNavigate } from 'react-router'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardTitle } from '@/components/ui/card'
import type { ResumableMockExam } from '@/mockExam/mockExam'
import { clock } from '@/mockExam/stopwatch'
import { paths } from './paths'

/** What a link to a Mock Exam can pass with it. */
export interface MockExamLinkState {
  /** The session ID of the unfinished Mock Exam to continue at once, instead of offering it first. */
  resume?: string
}

/** Offers the learner their unfinished Mock Exam, to resume or discard. */
export function UnfinishedMockExamCard({
  unfinished: { certification, exam, sessionId, questions, progress },
  onDiscard,
}: {
  unfinished: ResumableMockExam
  onDiscard: () => void
}) {
  const navigate = useNavigate()
  const { pathname } = useLocation()

  function resume() {
    const state: MockExamLinkState = { resume: sessionId }
    const to = paths.mockExam(certification, exam)
    void navigate(to, { state, replace: to === pathname })
  }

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
            <Button onClick={resume}>Resume</Button>
            <Button variant="outline" onClick={onDiscard}>
              Discard
            </Button>
          </div>
        </CardContent>
      </Card>
    </section>
  )
}
