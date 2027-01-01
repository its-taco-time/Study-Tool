import { useState } from 'react'
import type { Day } from '@/progress/progress'
import { percent } from './percent'

/** The graph shows no more days than this, so that each one can still be tapped on a phone. */
const DAYS_SHOWN = 60
/** Beyond this many days, only the chosen day keeps its dot, so that dots do not run together. */
const DOTTED_DAYS = 31

const GRIDLINES = [1, 0.5, 0]

const shortDate = (date: Date) => date.toLocaleDateString(undefined, { day: 'numeric', month: 'short' })
const share = (day: Day) => day.pointsEarned / day.pointsAvailable

/**
 * A line of the share of Points earned on each day, one evenly spaced step per day the learner
 * answered. The text is HTML around the drawing, so it stays readable on a narrow screen.
 */
export function ProgressGraph({ days }: { days: Day[] }) {
  const shown = days.slice(-DAYS_SHOWN)
  const [chosen, setChosen] = useState<number>()
  const selected = chosen ?? shown.length - 1
  const day = shown[selected]!
  const x = (index: number) => ((index + 0.5) / shown.length) * 100

  return (
    <div className="flex flex-col gap-3">
      <p role="status" className="text-sm tabular-nums">
        <span className="font-medium">
          {shortDate(day.date)}: {percent(share(day))} correct
        </span>{' '}
        <span className="text-muted-foreground">
          ({day.pointsEarned} of {day.pointsAvailable} Points)
        </span>
      </p>

      <div className="flex gap-2 pt-1 text-xs text-muted-foreground tabular-nums">
        <div aria-hidden className="relative h-40 w-9 shrink-0">
          {GRIDLINES.map((line) => (
            <span key={line} className="absolute right-0 translate-y-1/2" style={{ bottom: percent(line) }}>
              {percent(line)}
            </span>
          ))}
        </div>
        <div className="flex min-w-0 flex-1 flex-col gap-2">
          <div className="relative h-40 text-[#2a78d6] dark:text-[#3987e5]">
            {GRIDLINES.map((line) => (
              <div key={line} aria-hidden className="absolute inset-x-0 border-t" style={{ bottom: percent(line) }} />
            ))}
            <svg
              aria-hidden
              className="absolute inset-0 size-full overflow-visible"
              viewBox="0 0 100 100"
              preserveAspectRatio="none"
            >
              <polyline
                points={shown.map((each, index) => `${x(index)},${100 - share(each) * 100}`).join(' ')}
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinejoin="round"
                vectorEffect="non-scaling-stroke"
              />
            </svg>
            {/* A full-height column per day: a far bigger target than the dot. */}
            <div className="absolute inset-0 flex">
              {shown.map((each, index) => (
                <button
                  key={each.date.getTime()}
                  type="button"
                  className="relative h-full min-w-0 flex-1 cursor-pointer rounded-sm outline-none focus-visible:bg-muted/60"
                  aria-label={`${shortDate(each.date)}: ${percent(share(each))} correct, ${each.pointsEarned} of ${each.pointsAvailable} Points`}
                  aria-pressed={index === selected}
                  onClick={() => setChosen(index)}
                  onFocus={() => setChosen(index)}
                  onPointerEnter={() => setChosen(index)}
                >
                  {(shown.length <= DOTTED_DAYS || index === selected) && (
                    <span
                      aria-hidden
                      className={`absolute left-1/2 -translate-x-1/2 translate-y-1/2 rounded-full bg-current ring-2 ring-card ${index === selected ? 'size-3' : 'size-2'}`}
                      style={{ bottom: percent(share(each)) }}
                    />
                  )}
                </button>
              ))}
            </div>
          </div>
          <div aria-hidden className="flex justify-between gap-2">
            <span>{shortDate(shown[0]!.date)}</span>
            {shown.length > 1 && <span>{shortDate(shown.at(-1)!.date)}</span>}
          </div>
        </div>
      </div>

      <p className="text-sm text-muted-foreground">
        Each point is one day you answered Questions
        {days.length > DAYS_SHOWN && `. The graph shows your last ${DAYS_SHOWN} days`}.
      </p>

      <details className="text-sm">
        <summary className="cursor-pointer text-muted-foreground">Show as a table</summary>
        <table className="mt-2 w-full text-left tabular-nums">
          <caption className="sr-only">Correct answers by day</caption>
          <thead>
            <tr className="border-b">
              <th className="py-1 font-medium">Day</th>
              <th className="py-1 font-medium">Correct</th>
              <th className="py-1 font-medium">Points</th>
            </tr>
          </thead>
          <tbody>
            {days.map((each) => (
              <tr key={each.date.getTime()} className="border-b last:border-0">
                <td className="py-1">{shortDate(each.date)}</td>
                <td className="py-1">{percent(share(each))}</td>
                <td className="py-1">
                  {each.pointsEarned} of {each.pointsAvailable}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </div>
  )
}
