import type { Progress } from '@/progress/progress'

/** Mastery and Coverage as the learner reads them. Shows nothing for content with no Questions. */
export function ProgressSummary({ progress, className = '' }: { progress: Progress; className?: string }) {
  if (progress.coverage === undefined) return null

  return (
    <span className={`flex flex-wrap gap-x-3 text-sm text-muted-foreground tabular-nums ${className}`}>
      <span>{progress.mastery === undefined ? 'No Attempts yet' : `Mastery ${percent(progress.mastery)}`}</span>
      <span>Coverage {percent(progress.coverage)}</span>
    </span>
  )
}

function percent(share: number) {
  return `${Math.round(share * 100)}%`
}
