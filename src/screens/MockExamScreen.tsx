import { useEffect, useEffectEvent, useState } from 'react'
import { Link } from 'react-router'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import type { Domain, Exam } from '@/content/library'
import type { Question } from '@/content/questions'
import { useRouteContent } from '@/content/useLibrary'
import { interactionTypeFor } from '@/interactions'
import {
  type MockExamAnswers,
  type MockExamResult,
  mockExamQuestions,
  mockExamResult,
  planMockExam,
} from '@/mockExam/mockExam'
import { type LearnerStore, newId } from '@/storage/learnerStore'
import { useLearnerStore } from '@/storage/useLearnerStore'
import { NotFoundScreen } from './NotFoundScreen'
import { PageHeader } from './PageHeader'
import { paths } from './paths'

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
      <MockExam key={exam.code} exam={exam} examPath={paths.exam(certification, exam)} />
    </>
  )
}

/** A Mock Exam that is over. */
interface FinishedMockExam {
  result: MockExamResult
  timedOut: boolean
}

function MockExam({ exam, examPath }: { exam: Exam; examPath: string }) {
  const store = useLearnerStore()
  const [questions, setQuestions] = useState<Question[]>()
  const [finished, setFinished] = useState<FinishedMockExam>()
  const [saveFailed, setSaveFailed] = useState(false)

  if (!questions) {
    return <MockExamIntroduction exam={exam} onStart={() => setQuestions(mockExamQuestions(exam))} />
  }
  if (finished) return <MockExamSummary exam={exam} examPath={examPath} {...finished} saveFailed={saveFailed} />

  function finish(asked: Question[], answers: MockExamAnswers, timedOut: boolean) {
    setFinished({ result: mockExamResult(exam, asked, answers), timedOut })
    recordAttempts(store, asked, answers).catch((error: unknown) => {
      console.error('Could not record the Attempts', error)
      setSaveFailed(true)
    })
  }

  return (
    <MockExamQuestions
      questions={questions}
      timeLimitMinutes={exam.timeLimitMinutes}
      onFinish={(answers, timedOut) => finish(questions, answers, timedOut)}
    />
  )
}

/** Records an Attempt for each answered Question. An unanswered one is not an Attempt, so it does not affect progress. */
async function recordAttempts(store: LearnerStore, questions: Question[], answers: MockExamAnswers) {
  const sessionId = newId()
  const byId = new Map(questions.map((question) => [question.id, question]))
  await Promise.all(
    [...answers].map(([questionId, answer]) => {
      const question = byId.get(questionId)!
      const interaction = interactionTypeFor(question)!
      return store.recordAttempt({
        questionId,
        answer,
        pointsEarned: interaction.score(question, answer),
        pointsAvailable: interaction.parts(question),
        sessionId,
      })
    }),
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

/** The Questions in turn, with no feedback, against the clock. */
function MockExamQuestions({
  questions,
  timeLimitMinutes,
  onFinish,
}: {
  questions: Question[]
  timeLimitMinutes: number
  onFinish: (answers: MockExamAnswers, timedOut: boolean) => void
}) {
  const [position, setPosition] = useState(0)
  const [answers, setAnswers] = useState<MockExamAnswers>(new Map())
  const [deadline] = useState(() => Date.now() + timeLimitMinutes * 60_000)
  const [now, setNow] = useState(() => Date.now())

  const tick = useEffectEvent(() => {
    if (Date.now() >= deadline) onFinish(answers, true)
    else setNow(Date.now())
  })
  useEffect(() => {
    const ticking = setInterval(() => tick(), 1000)
    return () => clearInterval(ticking)
  }, [])

  function submit(question: Question, answer: unknown) {
    // Ticks can come late, such as when the phone was asleep, so an answer can arrive after time ran out.
    if (Date.now() >= deadline) return onFinish(answers, true)
    const updated = new Map(answers).set(question.id, answer)
    if (position + 1 === questions.length) return onFinish(updated, false)
    setAnswers(updated)
    setPosition(position + 1)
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
            {clock(deadline - now)}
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

/** Time left as minutes and seconds, such as "89:05". */
function clock(milliseconds: number) {
  const seconds = Math.max(0, Math.ceil(milliseconds / 1000))
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`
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
            <span className="text-2xl font-medium tabular-nums">{Math.round((pointsEarned / pointsAvailable) * 100)}%</span>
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
