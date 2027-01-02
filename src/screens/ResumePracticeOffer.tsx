import { useState } from 'react'
import { useLocation, useNavigate } from 'react-router'
import { isWholeExam, scopeLabel } from '@/practice/practiceScope'
import { useUnfinishedPractice } from '@/practice/useUnfinishedPractice'
import type { PracticeLinkState } from './PracticeScreen'
import { paths } from './paths'
import { ResumeCard } from './ResumeCard'

/**
 * When the app opens, offers to resume or discard a Practice session the learner
 * did not finish, such as one cut short by Android closing the app. The offer goes
 * away once the learner chooses, or moves elsewhere in the app. If Back returns to
 * where the app opened, the session is read again, so the offer is up to date.
 */
export function ResumePracticeOffer() {
  const location = useLocation()
  const [launchLocation] = useState(location.key)
  return location.key === launchLocation ? <UnfinishedPracticeCard /> : null
}

function UnfinishedPracticeCard() {
  const navigate = useNavigate()
  const onScreen = (useLocation().state as PracticeLinkState | null)?.resume
  const { unfinished, restore, discard } = useUnfinishedPractice()

  // After a reload, the Practice screen may already have resumed the session.
  if (!unfinished || unfinished.sessionId === onScreen) return null
  const { certification, exam, scope, sessionId, items, position } = unfinished

  return (
    <ResumeCard
      id="unfinished-practice"
      title="Unfinished Practice"
      description={
        <>
          {isWholeExam(scope) ? exam.name : `${exam.name}: ${scopeLabel(exam, scope)}`}. Question {position + 1} of{' '}
          {items.length}.
        </>
      }
      onResume={() => {
        // A new session started below this offer may have replaced the saved one.
        restore()
        const state: PracticeLinkState = { resume: sessionId }
        void navigate(paths.practice(certification, exam, scope), { state })
      }}
      onDiscard={discard}
    />
  )
}
