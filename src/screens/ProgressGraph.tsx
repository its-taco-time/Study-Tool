import { useState } from 'react'
import { type Day, QUESTION_SETS, type QuestionSet } from '@/progress/progress'
import { type Points, pointsText } from '@/scoring/points'
import { percent } from './percent'

/** The graph shows no more days than this, so that the dots do not run together on a phone. */
const DAYS_SHOWN = 30

const GRIDLINES = [1, 0.5, 0]

/**
 * How each set of Questions is drawn. The two differ in dash and dot shape as well as colour, and the
 * harder dot is hollow, so that a standard dot at the same height still shows inside it.
 */
const STYLES: Record<QuestionSet, { label: string; color: string; dash?: string; dot: string }> = {
  standard: {
    label: 'Standard',
    color: 'text-[#2a78d6] dark:text-[#3987e5]',
    dot: 'size-2 rounded-full bg-current ring-2 ring-card',
  },
  harder: {
    label: 'Harder',
    color: 'text-[#eb6834] dark:text-[#d95926]',
    dash: '6 4',
    dot: 'size-2.5 rotate-45 border-2 border-current',
  },
}

const share = (points: Points) => points.pointsEarned / points.pointsAvailable

const correct = (points: Points) => `${percent(share(points))} correct`

/**
 * A line of the share of Points earned on each day, one evenly spaced step per day the learner
 * answered. Harder Questions have a line of their own, which steps over the days without any.
 * The text is HTML around the drawing, so it stays readable on a narrow screen.
 */
export function ProgressGraph({ days }: { days: Day[] }) {
  const shown = days.slice(-DAYS_SHOWN)
  const [chosen, setChosen] = useState<number>()
  const selected = chosen ?? shown.length - 1
  const day = shown[selected]!
  // Until a harder Question is answered, there is one set and no need to name it.
  const named = days.some((each) => each.harder)
  const pointsBySet = (each: Day) => QUESTION_SETS.flatMap((set) => (each[set] ? [{ set, points: each[set] }] : []))
  // The legend names only the lines that the days on the graph have.
  const drawn = QUESTION_SETS.filter((set) => shown.some((each) => each[set]))
  // The year is only worth its space once the days fall in more than one.
  const year = days[0]!.date.getFullYear() === days.at(-1)!.date.getFullYear() ? undefined : 'numeric'
  const shortDate = (date: Date) => date.toLocaleDateString(undefined, { day: 'numeric', month: 'short', year })
  const x = (index: number) => ((index + 0.5) / shown.length) * 100
  const describe = (each: Day) =>
    pointsBySet(each)
      .map(({ set, points }) => `${named ? `${STYLES[set].label} ` : ''}${correct(points)}, ${pointsText(points)}`)
      .join('; ')

  return (
    <div className="flex flex-col gap-3">
      {named && (
        <ul className="flex flex-wrap gap-x-4 text-sm" aria-label="Lines on the graph">
          {drawn.map((set) => (
            <li key={set} className="flex items-center gap-2">
              <span aria-hidden className={`relative flex w-7 items-center justify-center ${STYLES[set].color}`}>
                <svg className="absolute inset-x-0 h-0.5 w-full overflow-visible">
                  <line
                    x1="0"
                    x2="100%"
                    y1="1"
                    y2="1"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeDasharray={STYLES[set].dash}
                  />
                </svg>
                <span className={`relative ${STYLES[set].dot}`} />
              </span>
              {STYLES[set].label}
            </li>
          ))}
        </ul>
      )}

      <div role="status" className="text-sm tabular-nums">
        {pointsBySet(day).map(({ set, points }) => (
          <p key={set}>
            <span className="font-medium">
              {shortDate(day.date)}
              {named && `, ${STYLES[set].label}`}: {correct(points)}
            </span>{' '}
            <span className="text-muted-foreground">({pointsText(points)})</span>
          </p>
        ))}
      </div>

      <div className="flex gap-2 pt-1 text-xs text-muted-foreground tabular-nums">
        <div aria-hidden className="relative h-40 w-9 shrink-0">
          {GRIDLINES.map((line) => (
            <span key={line} className="absolute right-0 translate-y-1/2" style={{ bottom: percent(line) }}>
              {percent(line)}
            </span>
          ))}
        </div>
        <div className="flex min-w-0 flex-1 flex-col gap-2">
          <div className="relative h-40">
            {GRIDLINES.map((line) => (
              <div key={line} aria-hidden className="absolute inset-x-0 border-t" style={{ bottom: percent(line) }} />
            ))}
            {drawn.map((set) => (
              <svg
                key={set}
                aria-hidden
                className={`absolute inset-0 size-full overflow-visible ${STYLES[set].color}`}
                viewBox="0 0 100 100"
                preserveAspectRatio="none"
              >
                <polyline
                  points={shown
                    .flatMap((each, index) => (each[set] ? [`${x(index)},${100 - share(each[set]) * 100}`] : []))
                    .join(' ')}
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinejoin="round"
                  strokeDasharray={STYLES[set].dash}
                  vectorEffect="non-scaling-stroke"
                />
              </svg>
            ))}
            {/* A full-height column per day: a far bigger target than the dots. */}
            <div className="absolute inset-0 flex">
              {shown.map((each, index) => (
                <button
                  key={each.date.getTime()}
                  type="button"
                  className="relative h-full min-w-0 flex-1 cursor-pointer rounded-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  aria-label={`${shortDate(each.date)}: ${describe(each)}`}
                  aria-pressed={index === selected}
                  onClick={() => setChosen(index)}
                  onFocus={() => setChosen(index)}
                  onPointerEnter={() => setChosen(index)}
                >
                  {pointsBySet(each).map(({ set, points }) => (
                    <span
                      key={set}
                      aria-hidden
                      className={`absolute left-1/2 -translate-x-1/2 translate-y-1/2 ${STYLES[set].color} ${STYLES[set].dot} ${index === selected ? 'scale-150' : ''}`}
                      style={{ bottom: percent(share(points)) }}
                    />
                  ))}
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
        {named ? 'Each dot is one set of Questions on one day' : 'Each dot is one day you answered Questions'}
        {days.length > DAYS_SHOWN && `. The graph shows your last ${DAYS_SHOWN} days`}.
      </p>

      <details className="text-sm">
        <summary className="cursor-pointer text-muted-foreground">Show as a table</summary>
        <table className="mt-2 w-full text-left tabular-nums">
          <caption className="sr-only">Correct answers by day</caption>
          <thead>
            <tr className="border-b">
              <th className="py-1 font-medium">Day</th>
              {named && <th className="py-1 font-medium">Questions</th>}
              <th className="py-1 font-medium">Correct</th>
              <th className="py-1 font-medium">Points</th>
            </tr>
          </thead>
          <tbody>
            {days.flatMap((each) =>
              pointsBySet(each).map(({ set, points }) => (
                <tr key={`${each.date.getTime()}-${set}`} className="border-b last:border-0">
                  <td className="py-1">{shortDate(each.date)}</td>
                  {named && <td className="py-1">{STYLES[set].label}</td>}
                  <td className="py-1">{percent(share(points))}</td>
                  <td className="py-1">
                    {points.pointsEarned} of {points.pointsAvailable}
                  </td>
                </tr>
              )),
            )}
          </tbody>
        </table>
      </details>
    </div>
  )
}
