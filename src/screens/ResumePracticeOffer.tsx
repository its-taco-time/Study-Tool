import { useState } from 'react'
import { useLocation, useNavigate } from 'react-router'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardTitle } from '@/components/ui/card'
import { useLibrary } from '@/content/useLibrary'
import { isWholeExam, objectivesInScope } from '@/practice/practiceScope'
import { useLearnerStore, useUnfinishedPractice } from '@/storage/useLearnerStore'
import { type PracticeLinkState, scopeLabel } from './PracticeScreen'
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
  const store = useLearnerStore()
  const library = useLibrary()
  const navigate = useNavigate()
  const onScreen = (useLocation().state as PracticeLinkState | null)?.resume
  const { value: unfinished } = useUnfinishedPractice()
  const [discarded, setDiscarded] = useState(false)

  // After a reload, the Practice screen may already have resumed the session.
  if (!unfinished || discarded || unfinished.sessionId === onScreen) return null

  const certification = library.certifications.find((c) => c.id === unfinished.certificationId)
  const exam = certification?.exams.find((e) => e.code === unfinished.examCode)
  // The Library no longer holds what the session covered, so it cannot be resumed.
  if (!certification || !exam || objectivesInScope(exam, unfinished.scope).length === 0) return null

  return (
    <section aria-labelledby="unfinished-practice">
      <Card>
        <CardContent className="flex flex-col gap-3">
          <div className="flex flex-col gap-1">
            <CardTitle id="unfinished-practice">Unfinished Practice</CardTitle>
            <CardDescription>
              {isWholeExam(unfinished.scope) ? exam.name : `${exam.name}: ${scopeLabel(exam, unfinished.scope)}`}. Question {unfinished.position + 1} of{' '}
              {unfinished.questionIds.length}.
            </CardDescription>
          </div>
          <div className="flex gap-2">
            <Button
              onClick={() => {
                // A new session started below this offer may have replaced the saved one.
                store
                  .savePractice(unfinished)
                  .catch((error: unknown) => console.error('Could not save the Practice session', error))
                const state: PracticeLinkState = { resume: unfinished.sessionId }
                void navigate(paths.practice(certification, exam, unfinished.scope), { state })
              }}
            >
              Resume
            </Button>
            <Button
              variant="outline"
              onClick={() => {
                setDiscarded(true)
                store
                  .endPractice(unfinished.sessionId)
                  .catch((error: unknown) => console.error('Could not discard the Practice session', error))
              }}
            >
              Discard
            </Button>
          </div>
        </CardContent>
      </Card>
    </section>
  )
}
