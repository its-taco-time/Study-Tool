import type { Progress } from '@/progress/progress'

/** Mastery and Coverage as the learner reads them. Shows nothing for content with no Questions. */
export function ProgressSummary({ progress }: { progress: Progress }) {
  if (progress.coverage === undefined) return null

  return (
    <span className="flex flex-wrap gap-x-3 text-sm text-muted-foreground tabular-nums">
      <span>{progress.mastery === undefined ? 'No Attempts yet' : `Mastery ${percent(progress.mastery)}`}</span>
      <span>Coverage {percent(progress.coverage)}</span>
    </span>
  )
}

export function percent(share: number) {
  return `${Math.round(share * 100)}%`
}
