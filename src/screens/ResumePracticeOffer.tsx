import { useEffect, useState } from 'react'
import { useLocation, useNavigate } from 'react-router'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardTitle } from '@/components/ui/card'
import { useLibrary } from '@/content/useLibrary'
import type { UnfinishedPractice } from '@/storage/learnerStore'
import { useLearnerStore } from '@/storage/useLearnerStore'
import type { PracticeLocationState } from './PracticeScreen'
import { paths } from './paths'

/**
 * When the app opens, offers to resume or discard a Practice session the learner
 * did not finish, such as one cut short by Android closing the app. The offer goes
 * away once the learner chooses, or moves elsewhere in the app.
 */
export function ResumePracticeOffer() {
  const store = useLearnerStore()
  const library = useLibrary()
  const navigate = useNavigate()
  const location = useLocation()
  const [launchLocation] = useState(location.key)
  const [unfinished, setUnfinished] = useState<UnfinishedPractice>()

  useEffect(() => {
    let current = true
    store.unfinishedPractice().then(
      (practice) => current && setUnfinished(practice),
      (error: unknown) => console.error('Could not read the unfinished Practice session', error),
    )
    return () => {
      current = false
    }
  }, [store])

  if (!unfinished || location.key !== launchLocation) return null

  const { certificationId, examCode, domainNumber, objectiveNumber } = unfinished.scope
  const certification = library.certifications.find((c) => c.id === certificationId)
  const exam = certification?.exams.find((e) => e.code === examCode)
  const domain = exam?.domains.find((d) => d.number === domainNumber)
  const objective = domain?.objectives.find((o) => o.number === objectiveNumber)
  // The Library no longer holds what the session covered, so it cannot be resumed.
  if (!certification || !exam || !domain || !objective) return null

  return (
    <section aria-labelledby="unfinished-practice">
      <Card>
        <CardContent className="flex flex-col gap-3">
          <div className="flex flex-col gap-1">
            <CardTitle id="unfinished-practice">Unfinished Practice</CardTitle>
            <CardDescription>
              {exam.name}: {objective.number} {objective.text}. Question {unfinished.position + 1} of{' '}
              {unfinished.questionIds.length}.
            </CardDescription>
          </div>
          <div className="flex gap-2">
            <Button
              onClick={() => {
                const state: PracticeLocationState = { resume: unfinished }
                void navigate(paths.practice(certification, exam, domain, objective), { state })
              }}
            >
              Resume
            </Button>
            <Button
              variant="outline"
              onClick={() => {
                setUnfinished(undefined)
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
