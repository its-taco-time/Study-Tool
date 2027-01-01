import { useState } from 'react'
import { useLocation, useNavigate } from 'react-router'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardTitle } from '@/components/ui/card'
import { isWholeExam, scopeLabel } from '@/practice/practiceScope'
import { useUnfinishedPractice } from '@/practice/useUnfinishedPractice'
import type { PracticeLinkState } from './PracticeScreen'
import { paths } from './paths'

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
    <section aria-labelledby="unfinished-practice">
      <Card>
        <CardContent className="flex flex-col gap-3">
          <div className="flex flex-col gap-1">
            <CardTitle id="unfinished-practice">Unfinished Practice</CardTitle>
            <CardDescription>
              {isWholeExam(scope) ? exam.name : `${exam.name}: ${scopeLabel(exam, scope)}`}. Question {position + 1} of{' '}
              {items.length}.
            </CardDescription>
          </div>
          <div className="flex gap-2">
            <Button
              onClick={() => {
                // A new session started below this offer may have replaced the saved one.
                restore()
                const state: PracticeLinkState = { resume: sessionId }
                void navigate(paths.practice(certification, exam, scope), { state })
              }}
            >
              Resume
            </Button>
            <Button variant="outline" onClick={discard}>
              Discard
            </Button>
          </div>
        </CardContent>
      </Card>
    </section>
  )
}
