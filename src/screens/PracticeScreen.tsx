import { useState } from 'react'
import { Link } from 'react-router'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import type { Objective } from '@/content/library'
import type { Question } from '@/content/questions'
import { useRouteContent } from '@/content/useLibrary'
import { interactionTypeFor, practisableQuestions } from '@/interactions'
import type { InteractionType } from '@/interactions/interactionType'
import { newId } from '@/storage/learnerStore'
import { useLearnerStore } from '@/storage/useLearnerStore'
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

/** Practice on one Objective: its Questions in turn, with feedback after each. */
export function PracticeScreen() {
  const { certification, exam, domain, objective } = useRouteContent()
  const [position, setPosition] = useState(0)
  /** The learner's answer to the current Question, once submitted. */
  const [answer, setAnswer] = useState<SubmittedAnswer>()
  const store = useLearnerStore()
  /** Every Attempt in this Practice session shares the session's ID. */
  const [sessionId] = useState(newId)
  const [saveFailed, setSaveFailed] = useState(false)

  if (!certification || !exam || !domain || !objective) return <NotFoundScreen />

  const questions = practisableQuestions(objective)
  const question = questions[position]
  const domainPath = paths.domain(certification, exam, domain)

  return (
    <>
      <PageHeader
        trail={[
          { label: 'Certifications', to: paths.home() },
          { label: certification.name, to: paths.certification(certification) },
          { label: exam.name, to: paths.exam(certification, exam) },
          { label: `${domain.number} ${domain.name}`, to: domainPath },
        ]}
        title={`Practice: ${objective.number}`}
      >
        <p className="text-sm text-muted-foreground">{objective.text}</p>
      </PageHeader>

      {question ? (
        <QuestionCard
          // A new Question starts with a clean answer form.
          key={question.id}
          question={question}
          interaction={interactionTypeFor(question)!}
          number={position + 1}
          total={questions.length}
          objective={objective}
          answer={answer}
          onSubmit={(value) => {
            setAnswer({ value })
            const interaction = interactionTypeFor(question)!
            store
              .recordAttempt({
                questionId: question.id,
                answer: value,
                pointsEarned: interaction.score(question, value),
                pointsAvailable: interaction.parts(question),
                sessionId,
              })
              .then(
                () => setSaveFailed(false),
                (error: unknown) => {
                  console.error('Could not record the Attempt', error)
                  setSaveFailed(true)
                },
              )
          }}
          next={
            position + 1 < questions.length ? (
              <Button
                size="lg"
                onClick={() => {
                  setPosition(position + 1)
                  setAnswer(undefined)
                }}
              >
                Next Question
              </Button>
            ) : (
              <Button asChild size="lg">
                <Link to={domainPath}>Finish Practice</Link>
              </Button>
            )
          }
        />
      ) : (
        <p className="text-muted-foreground">There are no Questions to practise for this Objective yet.</p>
      )}

      {saveFailed && (
        <p role="alert" className="text-sm text-destructive">
          Your last answer could not be saved on this device, so it does not count towards your progress.
        </p>
      )}
    </>
  )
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
