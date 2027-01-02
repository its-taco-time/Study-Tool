import { useLocation, useNavigate } from 'react-router'
import { type ResumableMockExam, timeLimitOf } from '@/mockExam/mockExam'
import { clock } from '@/mockExam/stopwatch'
import { paths } from './paths'
import { ResumeCard } from './ResumeCard'

/** What a link to a Mock Exam can pass with it. */
export interface MockExamLinkState {
  /** The session ID of the unfinished Mock Exam to continue at once, instead of offering it first. */
  resume?: string
}

/** Offers the learner their unfinished Mock Exam, to resume or discard. */
export function UnfinishedMockExamCard({
  unfinished: { certification, exam, sessionId, questions, progress, harderOnly },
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
    <ResumeCard
      id="unfinished-mock-exam"
      title="Unfinished Mock Exam"
      description={
        <>
          {exam.name}
          {harderOnly && ', harder Questions only'}. Question {progress.position + 1} of {questions.length}, with{' '}
          {clock(timeLimitOf(exam) - progress.timeUsed)} left.
        </>
      }
      onResume={resume}
      onDiscard={onDiscard}
    />
  )
}
