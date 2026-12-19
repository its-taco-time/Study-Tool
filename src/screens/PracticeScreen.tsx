import { useState } from 'react'
import { Link } from 'react-router'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import type { Objective } from '@/content/library'
import type { Question } from '@/content/questions'
import { useRouteContent } from '@/content/useLibrary'
import { interactionTypeFor } from '@/interactions'
import { NotFoundScreen } from './NotFoundScreen'
import { PageHeader } from './PageHeader'
import { paths } from './paths'

/** The Objective's Questions whose Interaction Type the app can present. */
export function practisableQuestions(objective: Objective): Question[] {
  return objective.questions.filter((question) => interactionTypeFor(question))
}

/** Practice on one Objective: its Questions in turn, with feedback after each. */
export function PracticeScreen() {
  const { certification, exam, domain, objective } = useRouteContent()
  const [position, setPosition] = useState(0)
  /** The learner's answer to the current Question, once submitted. */
  const [answer, setAnswer] = useState<{ value: unknown }>()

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
          number={position + 1}
          total={questions.length}
          objective={objective}
          answer={answer}
          onSubmit={(value) => setAnswer({ value })}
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
    </>
  )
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
  answer: { value: unknown } | undefined
  onSubmit: (answer: unknown) => void
  next: React.ReactNode
}) {
  const interaction = interactionTypeFor(question)!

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
          <Feedback question={question} objective={objective} answer={answer.value} next={next} />
        )}
      </CardContent>
    </Card>
  )
}

function Feedback({
  question,
  objective,
  answer,
  next,
}: {
  question: Question
  objective: Objective
  answer: unknown
  next: React.ReactNode
}) {
  const interaction = interactionTypeFor(question)!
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

      <div>{next}</div>
    </section>
  )
}
