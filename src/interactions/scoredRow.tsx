import { cn } from 'cn'
import { Badge } from '@/components/ui/badge'

/** One scored Part in a Question's feedback, outlined by whether it was right. */
export function ScoredRow({
  isCorrect,
  className,
  children,
}: {
  isCorrect: boolean
  className?: string
  children: React.ReactNode
}) {
  return (
    <li
      className={cn('flex gap-1 rounded-lg border p-3', isCorrect ? 'border-primary' : 'border-destructive', className)}
    >
      {children}
    </li>
  )
}

/** What the learner gave for a right Part, or what they gave and what was wanted for a wrong one. */
export function Verdict({
  isCorrect,
  badge,
  given,
  wrong,
  expected,
}: {
  isCorrect: boolean
  /** What the badge on a right Part says. */
  badge: string
  /** What the learner gave, shown when it is right. */
  given: React.ReactNode
  /** What to say about a wrong answer. Left out if the learner gave none. */
  wrong?: React.ReactNode
  /** What was wanted, shown when the learner did not give it. */
  expected: React.ReactNode
}) {
  return isCorrect ? (
    <div className="flex flex-wrap items-center gap-2">
      <span className="min-w-0">{given}</span>
      <Badge>{badge}</Badge>
    </div>
  ) : (
    <>
      {wrong !== undefined && <span className="text-destructive">{wrong}</span>}
      <span>{expected}</span>
    </>
  )
}
