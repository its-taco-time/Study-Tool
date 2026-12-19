import { useState } from 'react'
import { Link, useLocation, useSearchParams } from 'react-router'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import type { Exam, Objective } from '@/content/library'
import type { Question } from '@/content/questions'
import { useRouteContent } from '@/content/useLibrary'
import { interactionTypeFor } from '@/interactions'
import type { InteractionType } from '@/interactions/interactionType'
import { type Attempt, newId, type UnfinishedPractice } from '@/storage/learnerStore'
import { useAttempts, useLearnerStore } from '@/storage/useLearnerStore'
import {
  isWholeExam,
  objectivesInScope,
  type PracticeItem,
  type PracticeScope,
  practiceItems,
  scopeFromSearch,
} from '@/practice/practiceScope'
import { NotFoundScreen } from './NotFoundScreen'
import { PageHeader } from './PageHeader'
import { ReportQuestion } from './ReportQuestion'
import { paths } from './paths'

/**
 * The learner's answer once submitted. It is wrapped so that "not submitted yet"
 * (no SubmittedAnswer) stays distinct from any answer value an Interaction Type uses.
 */
interface SubmittedAnswer {
  value: unknown
}

/** What a link to Practice can pass with it. */
export interface PracticeLinkState {
  /** Where to send the learner back to when the session is over. */
  returnTo?: string
  /** An unfinished session to continue, instead of starting a new one. */
  resume?: UnfinishedPractice
}

/** Practice on the chosen scope: its Questions in turn, with feedback after each, then a summary. */
export function PracticeScreen() {
  const { certification, exam } = useRouteContent()
  const [searchParams] = useSearchParams()
  const location = useLocation()
  const attempts = useAttempts()

  if (!certification || !exam) return <NotFoundScreen />
  const scope = scopeFromSearch(searchParams)
  const objectives = objectivesInScope(exam, scope)
  if (objectives.length === 0) return <NotFoundScreen />

  const examPath = paths.exam(certification, exam)
  const linkState = location.state as PracticeLinkState | null
  const returnTo = linkState?.returnTo ?? examPath
  const resume =
    linkState?.resume?.certificationId === certification.id && linkState.resume.examCode === exam.code
      ? linkState.resume
      : undefined

  return (
    <>
      <PageHeader
        trail={[
          { label: 'Certifications', to: paths.home() },
          { label: certification.name, to: paths.certification(certification) },
          { label: exam.name, to: examPath },
        ]}
        title={`Practice: ${scopeLabel(exam, scope)}`}
      >
        {objectives.length === 1 && <p className="text-sm text-muted-foreground">{objectives[0]!.text}</p>}
      </PageHeader>

      {attempts ? (
        <PracticeSession
          // A new scope, or a resumed session, starts a new session component.
          key={`${location.search}|${resume?.sessionId ?? ''}`}
          {...(resume
            ? resumedSession(exam, scope, attempts, resume)
            : { items: practiceItems(exam, scope, attempts), results: [], position: 0, sessionId: newId() })}
          returnTo={returnTo}
          savedScope={{ certificationId: certification.id, examCode: exam.code, scope }}
        />
      ) : (
        <p className="text-muted-foreground">Loading…</p>
      )}
    </>
  )
}

/** The scope as the learner reads it, such as "1.0 Widgets, 2.1". */
export function scopeLabel(exam: Exam, scope: PracticeScope): string {
  if (isWholeExam(scope)) return exam.name
  return [
    ...exam.domains.filter((domain) => scope.domains.includes(domain.number)).map((domain) => `${domain.number} ${domain.name}`),
    ...exam.domains
      .filter((domain) => !scope.domains.includes(domain.number))
      .flatMap((domain) => domain.objectives)
      .filter((objective) => scope.objectives.includes(objective.number))
      .map((objective) => objective.number),
  ].join(', ')
}

/** One answered Question of the session. */
interface Result {
  item: PracticeItem
  pointsEarned: number
  pointsAvailable: number
}

/** Where a session starts: its Questions in order, and how far the learner already got. */
interface SessionStart {
  items: PracticeItem[]
  results: Result[]
  position: number
  answer?: SubmittedAnswer
  sessionId: string
}

/**
 * An unfinished session as it was saved: the same Questions in the same order, at the
 * same place. Its earlier answers come from the Attempts it recorded, for the summary.
 */
function resumedSession(exam: Exam, scope: PracticeScope, attempts: Attempt[], resume: UnfinishedPractice): SessionStart {
  const inScope = new Map(practiceItems(exam, scope, []).map((item) => [item.question.id, item]))
  const items = resume.questionIds.flatMap((id) => inScope.get(id) ?? [])
  const results = attempts
    .filter((attempt) => attempt.sessionId === resume.sessionId)
    .flatMap((attempt) => {
      const item = inScope.get(attempt.questionId)
      return item ? [{ item, pointsEarned: attempt.pointsEarned, pointsAvailable: attempt.pointsAvailable }] : []
    })
  return { items, results, position: resume.position, answer: resume.answer, sessionId: resume.sessionId }
}

function PracticeSession({
  items: itemsAtStart,
  results: resultsAtStart,
  position: positionAtStart,
  answer: answerAtStart,
  sessionId,
  returnTo,
  savedScope,
}: SessionStart & {
  returnTo: string
  /** What the saved session records about its scope, so it can be resumed. */
  savedScope: Pick<UnfinishedPractice, 'certificationId' | 'examCode' | 'scope'>
}) {
  /** The order is fixed when the session starts, so answering a Question does not move it. */
  const [items] = useState(itemsAtStart)
  const [position, setPosition] = useState(positionAtStart)
  /** The learner's answer to the current Question, once submitted. */
  const [answer, setAnswer] = useState<SubmittedAnswer | undefined>(answerAtStart)
  const [results, setResults] = useState<Result[]>(resultsAtStart)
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
  if (!item) return <p className="text-muted-foreground">There are no Questions to practise here yet.</p>
  const { question, objective } = item

  return (
    <>
      <QuestionCard
        // A new Question starts with a clean answer form.
        key={question.id}
        question={question}
        interaction={interactionTypeFor(question)!}
        number={position + 1}
        total={items.length}
        objective={objective}
        answer={answer}
        onSubmit={(value) => {
          setAnswer({ value })
          savePlace({ position, answer: { value } })
          const interaction = interactionTypeFor(question)!
          const pointsEarned = interaction.score(question, value)
          const pointsAvailable = interaction.parts(question)
          setResults([...results, { item, pointsEarned, pointsAvailable }])
          store
            .recordAttempt({ questionId: question.id, answer: value, pointsEarned, pointsAvailable, sessionId })
            .then(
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
function PracticeSummary({ results, returnTo }: { results: Result[]; returnTo: string }) {
  const total = tallyOf(results)
  const byObjective = new Map<Objective, Result[]>()
  for (const result of results) {
    byObjective.set(result.item.objective, [...(byObjective.get(result.item.objective) ?? []), result])
  }

  return (
    <Card>
      <CardContent>
        <section aria-labelledby="practice-summary" className="flex flex-col gap-4">
          <h2 id="practice-summary" className="font-heading text-lg font-medium">
            Practice summary
          </h2>
          <ul className="flex flex-wrap gap-2" aria-label="Session totals">
            <li><Badge className="h-6 px-3 text-sm">{pointsText(total)}</Badge></li>
            <li><Badge variant="outline" className="h-6 px-3 text-sm">{questionsText(total.questions)}</Badge></li>
          </ul>

          {results.length > 0 && (
            <table className="w-full text-left text-sm tabular-nums" aria-label="By Objective">
              <thead className="text-muted-foreground">
                <tr>
                  <th scope="col" className="py-1 font-medium">Objective</th>
                  <th scope="col" className="py-1 font-medium">Questions</th>
                  <th scope="col" className="py-1 font-medium">Points</th>
                </tr>
              </thead>
              <tbody>
                {[...byObjective].map(([objective, objectiveResults]) => {
                  const tally = tallyOf(objectiveResults)
                  return (
                    <tr key={objective.number} className="border-t">
                      <th scope="row" className="py-2 pr-3 font-normal">
                        {objective.number} {objective.text}
                      </th>
                      <td className="py-2 pr-3">{tally.questions}</td>
                      <td className="py-2">{tally.pointsEarned} of {tally.pointsAvailable}</td>
                    </tr>
                  )
                })}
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

function tallyOf(results: Result[]) {
  return {
    questions: results.length,
    pointsEarned: results.reduce((sum, result) => sum + result.pointsEarned, 0),
    pointsAvailable: results.reduce((sum, result) => sum + result.pointsAvailable, 0),
  }
}

function pointsText({ pointsEarned, pointsAvailable }: { pointsEarned: number; pointsAvailable: number }) {
  return `${pointsEarned} of ${pointsAvailable} Point${pointsAvailable === 1 ? '' : 's'} earned`
}

function questionsText(questions: number) {
  return `${questions} Question${questions === 1 ? '' : 's'} answered`
}

function QuestionCard({
  question,
  interaction,
  number,
  total,
  objective,
  answer,
  onSubmit,
  next,
}: {
  question: Question
  interaction: InteractionType<Question, unknown>
  number: number
  total: number
  objective: Objective
  answer: SubmittedAnswer | undefined
  onSubmit: (answer: unknown) => void
  next: React.ReactNode
}) {
  return (
    <Card>
      <CardContent className="flex flex-col gap-4">
        <p className="text-sm text-muted-foreground">
          Question {number} of {total}
        </p>
        <p className="font-medium">{question.prompt}</p>

        {answer === undefined ? (
          <interaction.Answering question={question} onSubmit={onSubmit} />
        ) : (
          <QuestionFeedback question={question} interaction={interaction} objective={objective} answer={answer.value} next={next} />
        )}
      </CardContent>
    </Card>
  )
}

/** What the learner sees after answering: the verdict, Points, explanations and the Objective tested. */
function QuestionFeedback({
  question,
  interaction,
  objective,
  answer,
  next,
}: {
  question: Question
  interaction: InteractionType<Question, unknown>
  objective: Objective
  answer: unknown
  next: React.ReactNode
}) {
  const available = interaction.parts(question)
  const earned = interaction.score(question, answer)
  const correct = earned === available

  return (
    <section aria-label="Feedback" className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-2">
        <Badge variant={correct ? 'default' : 'destructive'} className="h-6 px-3 text-sm">
          {correct ? 'Correct' : 'Incorrect'}
        </Badge>
        <span className="text-sm font-medium tabular-nums">
          {earned} of {available} Point{available === 1 ? '' : 's'}
        </span>
      </div>

      <interaction.Feedback question={question} answer={answer} />

      <div className="flex flex-col gap-1">
        <h2 className="font-heading font-medium">Explanation</h2>
        <p>{question.explanation}</p>
      </div>

      <p className="text-sm text-muted-foreground">
        Objective {objective.number}: {objective.text}
      </p>

      <ReportQuestion question={question} />

      <div>{next}</div>
    </section>
  )
}
