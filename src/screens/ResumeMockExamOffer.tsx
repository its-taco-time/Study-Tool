import { useState } from 'react'
import { useLocation, useMatch, useNavigate } from 'react-router'
import { useUnfinishedMockExam } from '@/mockExam/useUnfinishedMockExam'
import { type MockExamLinkState, UnfinishedMockExamCard } from './UnfinishedMockExamCard'
import { paths } from './paths'

/**
 * When the app opens, offers to resume or discard a Mock Exam the learner did not
 * finish. The offer goes away once the learner chooses, or moves elsewhere in the app.
 * The Mock Exam screen makes the same offer itself, so there is none here.
 */
export function ResumeMockExamOffer() {
  const navigate = useNavigate()
  const location = useLocation()
  const [launchLocation] = useState(location.key)
  const onMockExamScreen = useMatch('/:certificationId/:examCode/mock-exam')
  const { unfinished, discard } = useUnfinishedMockExam()

  if (!unfinished || location.key !== launchLocation || onMockExamScreen) return null

  return (
    <UnfinishedMockExamCard
      unfinished={unfinished}
      onResume={() => {
        const state: MockExamLinkState = { resume: unfinished.sessionId }
        void navigate(paths.mockExam(unfinished.certification, unfinished.exam), { state })
      }}
      onDiscard={discard}
    />
  )
}
