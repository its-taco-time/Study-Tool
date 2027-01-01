import { useState } from 'react'
import { Link, useLocation, useSearchParams } from 'react-router'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import type { Exam, Objective } from '@/content/library'
import type { Question } from '@/content/questions'
import { useLibrary, useRouteContent } from '@/content/useLibrary'
import { interactionTypeFor, scoreAnswer } from '@/interactions'
import { objectivesInScope, scopeFromSearch, scopeLabel } from '@/practice/practiceScope'
import {
  newPractice,
  type PracticeResult,
  type PracticeSession,
  resultsByObjective,
  resumablePractice,
  resumedPractice,
} from '@/practice/practiceSession'
import { pointsText, totalPoints } from '@/scoring/points'
import type { UnfinishedPractice } from '@/storage/learnerStore'
import { useAttempts, useLearnerStore, useSavedPractice } from '@/storage/useLearnerStore'
import { NotFoundScreen } from './NotFoundScreen'
import { PageHeader } from './PageHeader'
import { QuestionFeedback } from './QuestionFeedback'
import { paths, trailTo } from './paths'
import { SavedDataUnavailable } from './SavedDataUnavailable'

/**
 * The learner's answer once submitted. It is wrapped so that "not submitted yet"
 * (no SubmittedAnswer) stays distinct from any answer value an Interaction Type uses.
 */
type SubmittedAnswer = NonNullable<PracticeSession['answer']>

/** What a link to Practice can pass with it. */
export interface PracticeLinkState {
  /** Where to send the learner back to when the session is over. */
  returnTo?: string
  /**
   * The session ID of the unfinished session to continue, instead of starting a new one.
   * The browser keeps this across a reload, so where the learner is comes from the store.
   */
  resume?: string
}

/** Practice on the chosen scope: its Questions in turn, with feedback after each, then a summary. */
export function PracticeScreen() {
  const { certification, exam } = useRouteContent()
  const [searchParams] = useSearchParams()
  const location = useLocation()

  if (!certification || !exam) return <NotFoundScreen />
  const scope = scopeFromSearch(searchParams)
  const objectives = objectivesInScope(exam, scope)
  if (objectives.length === 0) return <NotFoundScreen />

  const examPath = paths.exam(certification, exam)
  const linkState = location.state as PracticeLinkState | null
  const returnTo = linkState?.returnTo ?? examPath

  return (
    <>
      <PageHeader trail={trailTo(certification, exam)} title={`Practice: ${scopeLabel(exam, scope)}`}>
        {objectives.length === 1 && !scope.review && (
          <p className="text-sm text-muted-foreground">{objectives[0]!.text}</p>
        )}
      </PageHeader>

      <StoredPractice
        // Each visit reads the store again, and starts a new session or resumes one. An
        // address typed by hand has no key of its own, so the path and scope count too.
        key={`${location.key}|${location.pathname}${location.search}`}
        exam={exam}
        resume={linkState?.resume}
        returnTo={returnTo}
        savedScope={{ certificationId: certification.id, examCode: exam.code, scope }}
      />
    </>
  )
}

/** What the saved session records about its scope, so it can be resumed. */
type SavedScope = Pick<UnfinishedPractice, 'certificationId' | 'examCode' | 'scope'>

/** Reads the learner's data, then starts a new session, or continues the one to `resume` if it is still unfinished. */
function StoredPractice({
  exam,
  resume,
  returnTo,
  savedScope,
}: {
  exam: Exam
  resume: string | undefined
  returnTo: string
  savedScope: SavedScope
}) {
  const attempts = useAttempts()
  const saved = useSavedPractice()
  const library = useLibrary()
  if (attempts.status === 'reading' || saved.status === 'reading') {
    return <p className="text-muted-foreground">Loading…</p>
  }

  const recorded = attempts.value ?? []
  // A session to resume is of this screen's Exam, so its Questions are loaded.
  const unfinished = saved.value && resumablePractice(library, saved.value)

  return (
    <>
      {(attempts.status === 'failed' || saved.status === 'failed') && (
        <SavedDataUnavailable>You can still practise, but your answers may not be saved.</SavedDataUnavailable>
      )}
      <PracticeQuestions
        start={() =>
          unfinished && unfinished.sessionId === resume
            ? resumedPractice(unfinished, recorded)
            : newPractice(exam, savedScope.scope, recorded)
        }
        returnTo={returnTo}
        savedScope={savedScope}
      />
    </>
  )
}

/** The session's Questions in turn, then its summary. */
function PracticeQuestions({
  start,
  returnTo,
  savedScope,
}: {
  /** Gives the session to start or go on with. It is called once, so the session keeps its ID and the order of its Questions. */
  start: () => PracticeSession
  returnTo: string
  savedScope: SavedScope
}) {
  const [session] = useState(start)
  const { sessionId, items } = session
  const [position, setPosition] = useState(session.position)
  /** The learner's answer to the current Question, once submitted. */
  const [answer, setAnswer] = useState(session.answer)
  const [results, setResults] = useState(session.results)
  const [ended, setEnded] = useState(false)
  const store = useLearnerStore()
  const [saveFailed, setSaveFailed] = useState(false)

  /** Saves where the learner is, so the session can be resumed if the app is closed. */
  function savePlace(place: Pick<UnfinishedPractice, 'position' | 'answer'>) {
    store
      .savePractice({ sessionId, ...savedScope, questionIds: items.map((item) => item.question.id), ...place })
      .catch((error: unknown) => console.error('Could not save the Practice session', error))
  }

  function end() {
    setEnded(true)
    store.endPractice(sessionId).catch((error: unknown) => console.error('Could not end the Practice session', error))
  }

  if (ended) return <PracticeSummary results={results} returnTo={returnTo} />

  const item = items[position]
  if (!item)
    return (
      <p className="text-muted-foreground">
        {savedScope.scope.review
          ? 'No missed Questions are due for review.'
          : 'There are no Questions to practise here yet.'}
      </p>
    )
  const { question, objective } = item

  return (
    <>
      <QuestionCard
        // A new Question starts with a clean answer form.
        key={question.id}
        question={question}
        number={position + 1}
        total={items.length}
        objective={objective}
        answer={answer}
        onSubmit={(value) => {
          setAnswer({ value })
          savePlace({ position, answer: { value } })
          const points = scoreAnswer(question, value)
          setResults([...results, { item, ...points }])
          store.recordAttempt({ questionId: question.id, answer: value, ...points, sessionId }).then(
            () => setSaveFailed(false),
            (error: unknown) => {
              console.error('Could not record the Attempt', error)
              setSaveFailed(true)
            },
          )
        }}
        next={
          position + 1 < items.length ? (
            <Button
              size="lg"
              onClick={() => {
                setPosition(position + 1)
                setAnswer(undefined)
                savePlace({ position: position + 1 })
              }}
            >
              Next Question
            </Button>
          ) : (
            <Button size="lg" onClick={end}>
              Finish Practice
            </Button>
          )
        }
      />

      {saveFailed && (
        <p role="alert" className="text-sm text-destructive">
          Your last answer could not be saved on this device, so it does not count towards your progress.
        </p>
      )}

      {/* The learner can stop at any time. An unanswered Question on screen does not count. */}
      <Button variant="outline" className="self-start" onClick={end}>
        End Practice
      </Button>
    </>
  )
}

/** The end of a session: Points earned, Questions answered, and both by Objective. */
function PracticeSummary({ results, returnTo }: { results: PracticeResult[]; returnTo: string }) {
  return (
    <Card>
      <CardContent>
        <section aria-labelledby="practice-summary" className="flex flex-col gap-4">
          <h2 id="practice-summary" className="font-heading text-lg font-medium">
            Practice summary
          </h2>
          <ul className="flex flex-wrap gap-2" aria-label="Session totals">
            <li>
              <Badge className="h-6 px-3 text-sm">{pointsText(totalPoints(results))} earned</Badge>
            </li>
            <li>
              <Badge variant="outline" className="h-6 px-3 text-sm">
                {questionsText(results.length)}
              </Badge>
            </li>
          </ul>

          {results.length > 0 && (
            <table className="w-full text-left text-sm tabular-nums" aria-label="By Objective">
              <thead className="text-muted-foreground">
                <tr>
                  <th scope="col" className="py-1 font-medium">
                    Objective
                  </th>
                  <th scope="col" className="py-1 font-medium">
                    Questions
                  </th>
                  <th scope="col" className="py-1 font-medium">
                    Points
                  </th>
                </tr>
              </thead>
              <tbody>
                {resultsByObjective(results).map(({ objective, questions, pointsEarned, pointsAvailable }) => (
                  <tr key={objective.number} className="border-t">
                    <th scope="row" className="py-2 pr-3 font-normal">
                      {objective.number} {objective.text}
                    </th>
                    <td className="py-2 pr-3">{questions}</td>
                    <td className="py-2">
                      {pointsEarned} of {pointsAvailable}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}

          <Button asChild size="lg" className="self-start">
            <Link to={returnTo}>Done</Link>
          </Button>
        </section>
      </CardContent>
    </Card>
  )
}

function questionsText(questions: number) {
  return `${questions} Question${questions === 1 ? '' : 's'} answered`
}

function QuestionCard({
  question,
  number,
  total,
  objective,
  answer,
  onSubmit,
  next,
}: {
  question: Question
  number: number
  total: number
  objective: Objective
  answer: SubmittedAnswer | undefined
  onSubmit: (answer: unknown) => void
  next: React.ReactNode
}) {
  const { Answering } = interactionTypeFor(question)

  return (
    <Card>
      <CardContent className="flex flex-col gap-4">
        <p className="text-sm text-muted-foreground">
          Question {number} of {total}
        </p>
        <p className="font-medium">{question.prompt}</p>

        {answer === undefined ? (
          <Answering question={question} onSubmit={onSubmit} />
        ) : (
          <QuestionFeedback
            question={question}
            objective={objective}
            scored={{ answer, ...scoreAnswer(question, answer.value) }}
            next={next}
          />
        )}
      </CardContent>
    </Card>
  )
}
