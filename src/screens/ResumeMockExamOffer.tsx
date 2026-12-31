import { useEffect, useState } from 'react'
import { useLocation, useMatch } from 'react-router'
import { useUnfinishedMockExam } from '@/mockExam/useUnfinishedMockExam'
import { UnfinishedMockExamCard } from './UnfinishedMockExamCard'

/**
 * When the app opens, offers to resume or discard a Mock Exam the learner did not
 * finish. The offer goes away once the learner chooses, or moves elsewhere in the app.
 * The Mock Exam screen makes the same offer itself, so there is none here.
 */
export function ResumeMockExamOffer() {
  const location = useLocation()
  const [launchLocation] = useState(location.key)
  const [movedOn, setMovedOn] = useState(false)
  const onMockExamScreen = useMatch('/:certificationId/:examCode/mock-exam')
  const { unfinished, discard } = useUnfinishedMockExam()

  // Back can return to the launch location, but by then the offer may be out of date.
  const elsewhere = location.key !== launchLocation
  useEffect(() => {
    if (elsewhere) setMovedOn(true)
  }, [elsewhere])

  if (!unfinished || elsewhere || movedOn || onMockExamScreen) return null

  return <UnfinishedMockExamCard unfinished={unfinished} onDiscard={discard} />
}
