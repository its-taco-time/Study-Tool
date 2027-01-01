import type { ReactNode } from 'react'
import { Badge } from '@/components/ui/badge'
import type { Objective } from '@/content/library'
import type { Question } from '@/content/questions'
import { answerFits, interactionTypeFor } from '@/interactions'
import { pointsText } from '@/scoring/points'
import type { ScoredQuestion } from '@/storage/learnerStore'
import { ReportQuestion } from './ReportQuestion'

/** An answer and the Points it earned. Without an answer, the Question was left unanswered. */
export type Scored = Pick<ScoredQuestion, 'answer' | 'pointsEarned' | 'pointsAvailable'>

/** What the learner sees about a scored Question: the verdict, Points, explanations and the Objective tested. */
export function QuestionFeedback({
  question,
  objective,
  scored,
  next,
}: {
  question: Question
  objective: Objective
  scored: Scored
  /** What the learner can do after reading it. */
  next?: ReactNode
}) {
  const { Feedback } = interactionTypeFor(question)
  /** A saved answer that the Question no longer takes cannot be shown, but its Points stand. */
  const shown = scored.answer && answerFits(question, scored.answer.value) ? scored.answer.value : undefined

  return (
    <section aria-label="Feedback" className="flex flex-col gap-4">
      <Verdict scored={scored} />

      <Feedback question={question} answer={shown} />

      <div className="flex flex-col gap-1">
        <h2 className="font-heading font-medium">Explanation</h2>
        <p>{question.explanation}</p>
      </div>

      <p className="text-sm text-muted-foreground">
        Objective {objective.number}: {objective.text}
      </p>

      <ReportQuestion question={question} />

      {next && <div>{next}</div>}
    </section>
  )
}

/** Whether the Question was answered correctly, and its Points. */
function Verdict({ scored }: { scored: Scored }) {
  const correct = scored.pointsEarned === scored.pointsAvailable
  return (
    <div className="flex flex-wrap items-center gap-2">
      <Badge variant={correct ? 'default' : 'destructive'} className="h-6 px-3 text-sm">
        {!scored.answer ? 'Not answered' : correct ? 'Correct' : 'Incorrect'}
      </Badge>
      <span className="text-sm font-medium tabular-nums">{pointsText(scored)}</span>
    </div>
  )
}
