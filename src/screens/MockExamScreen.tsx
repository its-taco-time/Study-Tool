import { Fragment, useEffect, useEffectEvent, useRef, useState } from 'react'
import { FlagIcon } from 'lucide-react'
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
import { newId } from '@/storage/learnerStore'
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

  // The learner chose to resume, on the offer here or the one that led here.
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
    if (unfinished) return <UnfinishedMockExamCard unfinished={unfinished} onDiscard={discard} />
    return <MockExamIntroduction exam={exam} onStart={() => setStarted(newMockExam(exam, newId()))} />
  }

  const { sessionId, questions } = session

  /** Saves how far the learner is, so the Mock Exam can be resumed if the app is closed. */
  function save({ position, answers, marked, timeUsed }: MockExamProgress) {
    store
      .saveMockExam({
        sessionId,
        certificationId: certification.id,
        examCode: exam.code,
        questionIds: questions.map((question) => question.id),
        marked,
        answers: answers.map(({ question, ...given }) => ({ questionId: question.id, ...given })),
        position,
        timeUsed,
      })
      .catch((error: unknown) => console.error('Could not save the Mock Exam', error))
  }

  /** Records an Attempt for each answered Question. An unanswered one is not an Attempt, so it does not affect progress. */
  function finish(answers: MockExamAnswer[], timedOut: boolean) {
    setFinished({ result: mockExamResult(exam, questions, answers), timedOut })
    store
      .submitMockExam(
        sessionId,
        answers.map(({ question, answer, answeredAt }) => ({
          questionId: question.id,
          answer,
          answeredAt,
          ...scoreAnswer(question, answer),
          sessionId,
        })),
      )
      .catch((error: unknown) => {
        console.error('Could not record the Attempts', error)
        setSaveFailed(true)
      })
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

/** How often the time used is saved, in milliseconds, in case the app is killed without warning. */
const SAVE_EVERY = 10_000

/** The Questions in any order, with no feedback, against the clock. A review screen comes before submitting. */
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
  const [progress, setProgress] = useState<Omit<MockExamProgress, 'timeUsed'>>(progressAtStart)
  const { position, answers, marked } = progress
  const [reviewing, setReviewing] = useState(false)
  const [timeUsed, setTimeUsed] = useState(progressAtStart.timeUsed)
  const [stopwatch] = useState(() => newStopwatch(progressAtStart.timeUsed))
  const over = useRef(false)
  const timeUsedAtLastSave = useRef(progressAtStart.timeUsed)

  const answerTo = (question: Question) => answers.find((given) => given.question.id === question.id)
  const isAnswered = (question: Question) => answerTo(question)?.complete ?? false
  const isMarked = (question: Question) => marked.includes(question.id)

  function save(latest: Omit<MockExamProgress, 'timeUsed'>) {
    // Closing this screen saves too, which must not bring back a Mock Exam that is over.
    if (over.current) return
    timeUsedAtLastSave.current = stopwatch.used()
    onProgress({ ...latest, timeUsed: timeUsedAtLastSave.current })
  }

  /** Every change is saved at once, so that it survives the app being closed. */
  function change(changes: Partial<Omit<MockExamProgress, 'timeUsed'>>) {
    const latest = { ...progress, ...changes }
    setProgress(latest)
    save(latest)
  }

  function finish(timedOut: boolean) {
    over.current = true
    onFinish(
      answers.filter((given) => given.complete),
      timedOut,
    )
  }

  const saveNow = useEffectEvent(() => save(progress))
  const tick = useEffectEvent(() => {
    const used = stopwatch.used()
    if (used >= timeLimit) return finish(true)
    setTimeUsed(used)
    if (used - timeUsedAtLastSave.current >= SAVE_EVERY) save(progress)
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

  /** Ticks can come late, so the learner can act after time ran out. */
  function finishIfTimeRanOut() {
    const ranOut = stopwatch.used() >= timeLimit
    if (ranOut) finish(true)
    return ranOut
  }

  /** The answers with this one in place of any earlier one to the same Question. The latest change comes last. */
  function answersWith(question: Question, answer: unknown, complete: boolean) {
    const others = answers.filter((given) => given.question.id !== question.id)
    return [...others, { question, answer, complete, answeredAt: new Date().toISOString() }]
  }

  function keep(question: Question, answer: unknown, complete: boolean) {
    if (!finishIfTimeRanOut()) change({ answers: answersWith(question, answer, complete) })
  }

  function submitAnswer(question: Question, answer: unknown) {
    if (finishIfTimeRanOut()) return
    const isLast = position + 1 === questions.length
    change({
      // Every change is kept as it is made. Only an answer the learner never changed, such as an order that was right from the start, is new here.
      answers: isAnswered(question) ? answers : answersWith(question, answer, true),
      position: isLast ? position : position + 1,
    })
    if (isLast) setReviewing(true)
  }

  function submitMockExam() {
    if (!finishIfTimeRanOut()) finish(false)
  }

  function toggleMark(question: Question) {
    change({ marked: isMarked(question) ? marked.filter((id) => id !== question.id) : [...marked, question.id] })
  }

  // The control that changed the view is often gone or far down the page, so focus and scroll go back to the top.
  const heading = useRef<HTMLHeadingElement>(null)
  useEffect(() => heading.current?.focus(), [position, reviewing])

  function goTo(next: number) {
    change({ position: next })
    setReviewing(false)
  }

  const question = questions[position]!
  const { Answering } = interactionTypeFor(question)!

  return (
    <Card>
      <CardContent className="flex flex-col gap-4">
        <div className="flex items-center justify-between gap-4 text-sm text-muted-foreground">
          <h2 ref={heading} tabIndex={-1} className="outline-none">
            {reviewing ? 'Review' : `Question ${position + 1} of ${questions.length}`}
          </h2>
          <p role="timer" aria-label="Time left" className="font-medium tabular-nums text-foreground">
            {clock(timeLimit - timeUsed)}
          </p>
        </div>
        {reviewing ? (
          // The keys keep one view's buttons from turning into the other's under a double click.
          <Fragment key="review">
            <ReviewList
              title="Unanswered"
              none="You answered every Question."
              questions={questions}
              includes={(each) => !isAnswered(each)}
              onOpen={goTo}
            />
            <ReviewList
              title="Marked for Review"
              none="No Questions are Marked for Review."
              questions={questions}
              includes={isMarked}
              onOpen={goTo}
            />
            <div className="flex flex-wrap gap-2 border-t pt-4">
              <Button size="lg" onClick={submitMockExam}>
                Submit Mock Exam
              </Button>
              <Button variant="outline" size="lg" onClick={() => goTo(position)}>
                Back to Question {position + 1}
              </Button>
            </div>
          </Fragment>
        ) : (
          <Fragment key="question">
            <p className="font-medium">{question.prompt}</p>
            <Answering
              // Each Question has its own answer form, which starts with what the learner gave before.
              key={question.id}
              question={question}
              initialAnswer={answerTo(question)?.answer}
              onChange={(answer, complete) => keep(question, answer, complete)}
              onSubmit={(answer) => submitAnswer(question, answer)}
            />
            <div className="flex flex-wrap gap-2 border-t pt-4">
              <Button variant="outline" size="lg" disabled={position === 0} onClick={() => goTo(position - 1)}>
                Previous
              </Button>
              <Button
                variant="outline"
                size="lg"
                disabled={position + 1 === questions.length}
                onClick={() => goTo(position + 1)}
              >
                Next
              </Button>
              <Button
                variant="outline"
                size="lg"
                className="aria-pressed:border-primary aria-pressed:bg-muted"
                aria-pressed={isMarked(question)}
                onClick={() => toggleMark(question)}
              >
                <FlagIcon className={isMarked(question) ? 'fill-current' : ''} />
                Mark for Review
              </Button>
              <Button variant="outline" size="lg" onClick={() => setReviewing(true)}>
                Review answers
              </Button>
            </div>
          </Fragment>
        )}
        <QuestionNavigation
          questions={questions}
          current={reviewing ? undefined : position}
          isAnswered={isAnswered}
          isMarked={isMarked}
          onOpen={goTo}
        />
      </CardContent>
    </Card>
  )
}

/** Every Question by number, showing which are answered and which are Marked for Review. Each one opens. */
function QuestionNavigation({
  questions,
  current,
  isAnswered,
  isMarked,
  onOpen,
}: {
  questions: Question[]
  /** The position of the Question on screen, if there is one. */
  current: number | undefined
  isAnswered: (question: Question) => boolean
  isMarked: (question: Question) => boolean
  onOpen: (position: number) => void
}) {
  return (
    <nav aria-label="Questions" className="grid grid-cols-[repeat(auto-fill,minmax(2.75rem,1fr))] gap-2">
      {questions.map((question, position) => {
        const answered = isAnswered(question)
        const marked = isMarked(question)
        return (
          <Button
            key={question.id}
            variant={answered ? 'secondary' : 'outline'}
            size="lg"
            className="tabular-nums aria-[current]:border-primary"
            aria-label={`Question ${position + 1}, ${answered ? 'answered' : 'unanswered'}${marked ? ', Marked for Review' : ''}`}
            aria-current={position === current ? 'step' : undefined}
            onClick={() => onOpen(position)}
          >
            {position + 1}
            {marked && <FlagIcon className="size-3 fill-current" />}
          </Button>
        )
      })}
    </nav>
  )
}

/** The Questions that `includes` picks, by their number in the Mock Exam. Each one opens. */
function ReviewList({
  title,
  none,
  questions,
  includes,
  onOpen,
}: {
  title: string
  /** What to say when there are no such Questions. */
  none: string
  questions: Question[]
  includes: (question: Question) => boolean
  onOpen: (position: number) => void
}) {
  const listed = questions.flatMap((question, position) => (includes(question) ? [{ question, position }] : []))

  return (
    <section aria-label={title} className="flex flex-col gap-2">
      <h2 className="font-heading font-medium">
        {title} ({listed.length})
      </h2>
      {listed.length === 0 && <p className="text-sm text-muted-foreground">{none}</p>}
      <ul className="flex flex-col gap-1">
        {listed.map(({ question, position }) => (
          <li key={question.id}>
            <Button
              variant="outline"
              className="h-auto min-h-9 w-full justify-start gap-2 py-1.5 text-left whitespace-normal"
              onClick={() => onOpen(position)}
            >
              <span className="tabular-nums">{position + 1}.</span>
              <span className="line-clamp-2">{question.prompt}</span>
            </Button>
          </li>
        ))}
      </ul>
    </section>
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
              Your answers could not be saved on this device, so they do not count towards your progress.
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
