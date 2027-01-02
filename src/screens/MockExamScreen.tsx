import { useEffect, useState } from 'react'
import { useLocation, useNavigate } from 'react-router'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import type { Certification, Domain, Exam } from '@/content/library'
import { useRouteContent } from '@/content/useLibrary'
import {
  type MockExamAnswer,
  type MockExamProgress,
  type MockExamSession,
  hasHarderQuestions,
  mockExamSubmission,
  newMockExam,
  planMockExam,
  savedMockExam,
  timeLimitOf,
} from '@/mockExam/mockExam'
import { useHarderOnly } from '@/mockExam/useHarderOnly'
import { useUnfinishedMockExam } from '@/mockExam/useUnfinishedMockExam'
import { type ScoredQuestion, newId } from '@/storage/learnerStore'
import { useLearnerStore } from '@/storage/useLearnerStore'
import { LoadFailed } from './LoadFailed'
import { MockExamHistory } from './MockExamHistory'
import { MockExamOutcome } from './MockExamOutcome'
import { MockExamRun } from './MockExamRun'
import { NotFoundScreen } from './NotFoundScreen'
import { PageHeader } from './PageHeader'
import { paths, trailTo } from './paths'
import { type MockExamLinkState, UnfinishedMockExamCard } from './UnfinishedMockExamCard'

/** A Mock Exam for one Exam: what to expect, then its Questions with no feedback, then the result. */
export function MockExamScreen() {
  const { certification, exam } = useRouteContent()
  if (!certification || !exam) return <NotFoundScreen />

  return (
    <>
      <PageHeader trail={trailTo(certification, exam)} title={`Mock Exam: ${exam.name}`} />
      <MockExam key={exam.code} certification={certification} exam={exam} />
    </>
  )
}

/** A Mock Exam that is over. */
interface FinishedMockExam {
  /** Every Question, in the order asked. */
  questions: ScoredQuestion[]
  timedOut: boolean
}

function MockExam({ certification, exam }: { certification: Certification; exam: Exam }) {
  const store = useLearnerStore()
  const navigate = useNavigate()
  const location = useLocation()
  const { loading, failed, unfinished, discard } = useUnfinishedMockExam()
  const [started, setStarted] = useState<MockExamSession>()
  const [finished, setFinished] = useState<FinishedMockExam>()
  const [saveFailed, setSaveFailed] = useState(false)

  // The learner chose to resume, on the offer here or the one that led here.
  const resumeAtOnce = (location.state as MockExamLinkState | null)?.resume
  const resumed =
    unfinished && unfinished.exam === exam && unfinished.sessionId === resumeAtOnce ? unfinished : undefined
  if (resumed && !started) setStarted(resumed)
  const session = started ?? resumed

  // The browser keeps a link's state across a reload, so it is cleared once used: a
  // reload then offers the Mock Exam again, instead of starting the clock unasked.
  const linkIsUsed = started !== undefined && started.sessionId === resumeAtOnce
  useEffect(() => {
    if (linkIsUsed) void navigate(location.pathname, { replace: true, state: null })
  }, [linkIsUsed, navigate, location.pathname])

  if (finished) {
    return (
      <MockExamOutcome
        exam={exam}
        doneTo={paths.exam(certification, exam)}
        {...finished}
        harderOnly={session?.harderOnly}
        saveFailed={saveFailed}
      />
    )
  }
  if (!session) {
    if (loading) return <p className="text-muted-foreground">Loading…</p>
    // A new Mock Exam would replace the unfinished one, so the learner has to choose that.
    if (failed) {
      return (
        <>
          <LoadFailed message="You have an unfinished Mock Exam that could not be loaded. Check your connection, then try again.">
            <Button variant="outline" onClick={discard}>
              Discard it
            </Button>
          </LoadFailed>
          <MockExamHistory certification={certification} exam={exam} />
        </>
      )
    }
    return (
      <>
        {unfinished ? (
          <UnfinishedMockExamCard unfinished={unfinished} onDiscard={discard} />
        ) : (
          <MockExamIntroduction
            exam={exam}
            onStart={(harderOnly) => setStarted(newMockExam(exam, newId(), harderOnly))}
          />
        )}
        <MockExamHistory certification={certification} exam={exam} />
      </>
    )
  }

  /** Saves how far the learner is, so the Mock Exam can be resumed if the app is closed. */
  const save = (progress: MockExamProgress) => {
    store
      .saveMockExam(savedMockExam(certification, exam, session, progress))
      .catch((error: unknown) => console.error('Could not save the Mock Exam', error))
  }

  const finish = (answers: MockExamAnswer[], timedOut: boolean) => {
    const { record, attempts } = mockExamSubmission(exam, session, answers, timedOut)
    setFinished({ questions: record.questions, timedOut })
    store.submitMockExam(record, attempts).catch((error: unknown) => {
      console.error('Could not record the Mock Exam', error)
      setSaveFailed(true)
    })
  }

  return (
    <MockExamRun
      questions={session.questions}
      progressAtStart={session.progress}
      timeLimit={timeLimitOf(exam)}
      onProgress={save}
      onFinish={finish}
    />
  )
}

/** What the learner is about to take, with a warning if the Question Bank is too small for a full Mock Exam. */
function MockExamIntroduction({ exam, onStart }: { exam: Exam; onStart: (harderOnly: boolean) => void }) {
  const [wanted, setWanted] = useHarderOnly()
  const offered = hasHarderQuestions(exam)
  const harderOnly = offered && wanted
  const { size, shortDomains, emptyDomains } = planMockExam(exam, harderOnly)
  const questions = harderOnly ? 'harder Questions' : 'Questions'

  return (
    <Card>
      <CardContent className="flex flex-col gap-4">
        {offered && (
          <div className="flex flex-col gap-1">
            <label className="flex items-center gap-3 font-medium">
              <input
                type="checkbox"
                className="size-5 accent-primary"
                checked={wanted}
                onChange={(event) => setWanted(event.target.checked)}
                aria-describedby="harder-only-help"
              />
              Harder Questions only
            </label>
            <p id="harder-only-help" className="text-sm text-muted-foreground">
              These are written to be harder than the real Exam, so expect a lower score. They have no scenarios.
            </p>
          </div>
        )}
        {size === 0 ? (
          <p className="text-muted-foreground">
            You cannot take a Mock Exam for {exam.name} yet. The Question Bank has no {questions} yet for:{' '}
            {names(emptyDomains)}.
          </p>
        ) : (
          <>
            <p>
              {size} Questions in {exam.timeLimitMinutes} minutes. You get no feedback until the end. When the time runs
              out, the Mock Exam is submitted for you.
            </p>
            {shortDomains.length > 0 && (
              <p
                role="note"
                aria-label="Shorter Mock Exam"
                className="rounded-lg border border-destructive p-3 text-sm"
              >
                This Mock Exam has {size} Questions instead of {exam.questionLimit}, so its result is less
                representative. The Question Bank has too few {questions} for: {names(shortDomains)}.
              </p>
            )}
            <Button size="lg" className="self-start" onClick={() => onStart(harderOnly)}>
              Start Mock Exam
            </Button>
          </>
        )}
      </CardContent>
    </Card>
  )
}

function names(domains: Domain[]) {
  return domains.map((domain) => domain.name).join(', ')
}
