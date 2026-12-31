import { useEffect, useEffectEvent, useRef, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import type { Certification, Domain, Exam } from '@/content/library'
import type { Question } from '@/content/questions'
import { useRouteContent } from '@/content/useLibrary'
import { interactionTypeFor, scoreAnswer } from '@/interactions'
import {
  type MockExamAnswer,
  type MockExamProgress,
  type MockExamResult,
  type MockExamSession,
  mockExamResult,
  newMockExam,
  planMockExam,
} from '@/mockExam/mockExam'
import { clock, newStopwatch } from '@/mockExam/stopwatch'
import { useUnfinishedMockExam } from '@/mockExam/useUnfinishedMockExam'
import { type LearnerStore, newId } from '@/storage/learnerStore'
import { useLearnerStore } from '@/storage/useLearnerStore'
import { NotFoundScreen } from './NotFoundScreen'
import { PageHeader } from './PageHeader'
import { paths } from './paths'
import { type MockExamLinkState, UnfinishedMockExamCard } from './UnfinishedMockExamCard'

/** A Mock Exam for one Exam: what to expect, then its Questions with no feedback, then the result. */
export function MockExamScreen() {
  const { certification, exam } = useRouteContent()
  if (!certification || !exam) return <NotFoundScreen />

  return (
    <>
      <PageHeader
        trail={[
          { label: 'Certifications', to: paths.home() },
          { label: certification.name, to: paths.certification(certification) },
          { label: exam.name, to: paths.exam(certification, exam) },
        ]}
        title={`Mock Exam: ${exam.name}`}
      />
      <MockExam key={exam.code} certification={certification} exam={exam} />
    </>
  )
}

/** A Mock Exam that is over. */
interface FinishedMockExam {
  result: MockExamResult
  timedOut: boolean
}

function MockExam({ certification, exam }: { certification: Certification; exam: Exam }) {
  const store = useLearnerStore()
  const navigate = useNavigate()
  const location = useLocation()
  const { loading, unfinished, discard } = useUnfinishedMockExam()
  const [started, setStarted] = useState<MockExamSession>()
  const [finished, setFinished] = useState<FinishedMockExam>()
  const [saveFailed, setSaveFailed] = useState(false)

  // The learner already chose to resume, on the offer that led here.
  const resumeAtOnce = (location.state as MockExamLinkState | null)?.resume
  const resumed = unfinished && unfinished.exam === exam && unfinished.sessionId === resumeAtOnce ? unfinished : undefined
  const session = started ?? resumed

  // The browser keeps a link's state across a reload, so it is cleared once used: a
  // reload then offers the Mock Exam again, instead of starting the clock unasked.
  useEffect(() => {
    if (!resumed || started) return
    setStarted(resumed)
    void navigate(location.pathname, { replace: true, state: null })
  }, [resumed, started, navigate, location.pathname])

  if (finished) {
    return <MockExamSummary exam={exam} examPath={paths.exam(certification, exam)} {...finished} saveFailed={saveFailed} />
  }
  if (!session) {
    if (loading) return <p className="text-muted-foreground">Loading…</p>
    if (unfinished) {
      return (
        <UnfinishedMockExamCard
          unfinished={unfinished}
          onResume={() => {
            if (unfinished.exam === exam) return setStarted(unfinished)
            const state: MockExamLinkState = { resume: unfinished.sessionId }
            void navigate(paths.mockExam(unfinished.certification, unfinished.exam), { state })
          }}
          onDiscard={discard}
        />
      )
    }
    return <MockExamIntroduction exam={exam} onStart={() => setStarted(newMockExam(exam, newId()))} />
  }

  const { sessionId, questions } = session

  /** Saves how far the learner is, so the Mock Exam can be resumed if the app is closed. */
  function save({ position, answers, timeUsed }: MockExamProgress) {
    store
      .saveMockExam({
        sessionId,
        certificationId: certification.id,
        examCode: exam.code,
        questionIds: questions.map((question) => question.id),
        answers: answers.map(({ question, ...given }) => ({ questionId: question.id, ...given })),
        position,
        timeUsed,
      })
      .catch((error: unknown) => console.error('Could not save the Mock Exam', error))
  }

  function finish(answers: MockExamAnswer[], timedOut: boolean) {
    setFinished({ result: mockExamResult(exam, questions, answers), timedOut })
    recordAttempts(store, sessionId, answers).catch((error: unknown) => {
      console.error('Could not record the Attempts', error)
      setSaveFailed(true)
    })
    store.endMockExam(sessionId).catch((error: unknown) => console.error('Could not end the Mock Exam', error))
  }

  return (
    <MockExamQuestions
      questions={questions}
      progressAtStart={session.progress}
      timeLimit={exam.timeLimitMinutes * 60_000}
      onProgress={save}
      onFinish={finish}
    />
  )
}

/** Records an Attempt for each answered Question. An unanswered one is not an Attempt, so it does not affect progress. */
async function recordAttempts(store: LearnerStore, sessionId: string, answers: MockExamAnswer[]) {
  await Promise.all(
    answers.map(({ question, answer, answeredAt }) =>
      store.recordAttempt({ questionId: question.id, answer, answeredAt, ...scoreAnswer(question, answer), sessionId }),
    ),
  )
}

/** What the learner is about to take, with a warning if the Question Bank is too small for a full Mock Exam. */
function MockExamIntroduction({ exam, onStart }: { exam: Exam; onStart: () => void }) {
  const { size, shortDomains, emptyDomains } = planMockExam(exam)

  if (size === 0) {
    return (
      <p className="text-muted-foreground">
        You cannot take a Mock Exam for {exam.name} yet. The Question Bank has no Questions yet for: {names(emptyDomains)}.
      </p>
    )
  }

  return (
    <Card>
      <CardContent className="flex flex-col gap-4">
        <p>
          {size} Questions in {exam.timeLimitMinutes} minutes. You get no feedback until the end. When the time runs out, the
          Mock Exam is submitted for you.
        </p>
        {shortDomains.length > 0 && (
          <p role="note" aria-label="Shorter Mock Exam" className="rounded-lg border border-destructive p-3 text-sm">
            This Mock Exam has {size} Questions instead of {exam.questionLimit}, so its result is less representative. The
            Question Bank has too few Questions for: {names(shortDomains)}.
          </p>
        )}
        <Button size="lg" className="self-start" onClick={onStart}>
          Start Mock Exam
        </Button>
      </CardContent>
    </Card>
  )
}

function names(domains: Domain[]) {
  return domains.map((domain) => domain.name).join(', ')
}

/** How often the time used is saved, in case the app is killed without warning. */
const SAVE_EVERY = 10_000

/** The Questions in turn, with no feedback, against the clock. */
function MockExamQuestions({
  questions,
  progressAtStart,
  timeLimit,
  onProgress,
  onFinish,
}: {
  questions: Question[]
  progressAtStart: MockExamProgress
  /** In milliseconds. */
  timeLimit: number
  /** Called whenever there is progress to save, until the Mock Exam finishes. */
  onProgress: (progress: MockExamProgress) => void
  onFinish: (answers: MockExamAnswer[], timedOut: boolean) => void
}) {
  const [position, setPosition] = useState(progressAtStart.position)
  const [answers, setAnswers] = useState(progressAtStart.answers)
  const [timeUsed, setTimeUsed] = useState(progressAtStart.timeUsed)
  const [stopwatch] = useState(() => newStopwatch(progressAtStart.timeUsed))
  const over = useRef(false)
  const savedAt = useRef(progressAtStart.timeUsed)

  function save(progress: Omit<MockExamProgress, 'timeUsed'>) {
    // Closing this screen saves too, which must not bring back a Mock Exam that is over.
    if (over.current) return
    savedAt.current = stopwatch.used()
    onProgress({ ...progress, timeUsed: savedAt.current })
  }

  function finish(finalAnswers: MockExamAnswer[], timedOut: boolean) {
    over.current = true
    onFinish(finalAnswers, timedOut)
  }

  const saveNow = useEffectEvent(() => save({ position, answers }))
  const tick = useEffectEvent(() => {
    const used = stopwatch.used()
    if (used >= timeLimit) return finish(answers, true)
    setTimeUsed(used)
    if (used - savedAt.current >= SAVE_EVERY) save({ position, answers })
  })

  // The clock runs only while the app is in the foreground and this screen is open.
  useEffect(() => {
    const pause = () => {
      stopwatch.stop()
      saveNow()
    }
    const followVisibility = () => (document.visibilityState === 'visible' ? stopwatch.start() : pause())
    followVisibility()
    saveNow()
    document.addEventListener('visibilitychange', followVisibility)
    const ticking = setInterval(() => tick(), 1000)
    return () => {
      document.removeEventListener('visibilitychange', followVisibility)
      clearInterval(ticking)
      pause()
    }
  }, [stopwatch])

  function submit(question: Question, answer: unknown) {
    // Ticks can come late, so an answer can arrive after time ran out.
    if (stopwatch.used() >= timeLimit) return finish(answers, true)
    const updated = [...answers, { question, answer, answeredAt: new Date().toISOString() }]
    if (position + 1 === questions.length) return finish(updated, false)
    setAnswers(updated)
    setPosition(position + 1)
    save({ position: position + 1, answers: updated })
  }

  const question = questions[position]!
  const { Answering } = interactionTypeFor(question)!

  return (
    <Card>
      <CardContent className="flex flex-col gap-4">
        <div className="flex items-center justify-between gap-4 text-sm text-muted-foreground">
          <p>
            Question {position + 1} of {questions.length}
          </p>
          <p role="timer" aria-label="Time left" className="font-medium tabular-nums text-foreground">
            {clock(timeLimit - timeUsed)}
          </p>
        </div>
        <p className="font-medium">{question.prompt}</p>
        <Answering
          // A new Question starts with a clean answer form.
          key={question.id}
          question={question}
          onSubmit={(answer) => submit(question, answer)}
        />
      </CardContent>
    </Card>
  )
}

/** The percentage of Points earned, to one decimal place and rounded down, so only a perfect result reads 100%. */
function percentage(pointsEarned: number, pointsAvailable: number) {
  return `${Math.floor((pointsEarned * 1000) / pointsAvailable) / 10}%`
}

/** The result: the percentage of Points, the estimated scaled score and pass or fail. */
function MockExamSummary({
  exam,
  examPath,
  result,
  timedOut,
  saveFailed,
}: FinishedMockExam & {
  exam: Exam
  examPath: string
  saveFailed: boolean
}) {
  const { pointsEarned, pointsAvailable, unanswered, scaledScore, passed } = result

  return (
    <Card>
      <CardContent>
        <section aria-labelledby="mock-exam-result" className="flex flex-col gap-4">
          <h2 id="mock-exam-result" className="font-heading text-lg font-medium">
            Mock Exam result
          </h2>
          {timedOut && <p>Time ran out, so the Mock Exam was submitted for you.</p>}
          <div className="flex items-center gap-3">
            <Badge variant={passed ? 'default' : 'destructive'} className="h-6 px-3 text-sm">
              {passed ? 'Pass' : 'Fail'}
            </Badge>
            <span className="text-2xl font-medium tabular-nums">{percentage(pointsEarned, pointsAvailable)}</span>
            <span className="text-sm text-muted-foreground tabular-nums">
              {pointsEarned} of {pointsAvailable} Points
            </span>
          </div>
          <div className="flex flex-col gap-1">
            <p className="font-medium tabular-nums">Estimated score: {scaledScore}</p>
            <p className="text-sm text-muted-foreground">
              The pass mark is {exam.passMark}, on a scale of {exam.scale.min}–{exam.scale.max}. This score is only an estimate:
              the real Exam may turn Points into a score in another way.
            </p>
          </div>
          {unanswered > 0 && (
            <p className="text-sm">
              {unanswered === 1 ? '1 Question was' : `${unanswered} Questions were`} not answered. Unanswered Questions score
              zero here, but do not change your progress.
            </p>
          )}
          {saveFailed && (
            <p role="alert" className="text-sm text-destructive">
              Some of your answers could not be saved on this device, so they do not count towards your progress.
            </p>
          )}
          <Button asChild size="lg" className="self-start">
            <Link to={examPath}>Done</Link>
          </Button>
        </section>
      </CardContent>
    </Card>
  )
}
