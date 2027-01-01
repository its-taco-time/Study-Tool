import { Link } from 'react-router'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent } from '@/components/ui/card'
import { useRouteContent } from '@/content/useLibrary'
import { dailyPoints, STRONG_ATTEMPTS, STRONG_MASTERY, strengths } from '@/progress/progress'
import { useAttempts } from '@/storage/useLearnerStore'
import { NotFoundScreen } from './NotFoundScreen'
import { PageHeader } from './PageHeader'
import { paths, trailTo } from './paths'
import { percent } from './percent'
import { ProgressGraph } from './ProgressGraph'
import { SavedDataUnavailable } from './SavedDataUnavailable'

/** How the learner's answers on one Exam have gone over time, and what they are doing well in. */
export function ProgressScreen() {
  const { certification, exam } = useRouteContent()
  const { status, value: attempts } = useAttempts()
  if (!certification || !exam) return <NotFoundScreen />

  const days = attempts && dailyPoints(exam, attempts)
  const strong = attempts && strengths(exam, attempts)

  return (
    <>
      <PageHeader trail={trailTo(certification, exam)} title="Progress" />

      {status === 'failed' && <SavedDataUnavailable>Try to close the app and open it again.</SavedDataUnavailable>}

      {days && days.length === 0 && (
        <p className="text-muted-foreground">No Attempts yet. Answer some Questions and your progress shows here.</p>
      )}

      {days && strong && days.length > 0 && (
        <>
          <section className="flex flex-col gap-3" aria-labelledby="over-time">
            <h2 id="over-time" className="font-heading text-lg font-medium">
              Correct answers over time
            </h2>
            <Card>
              <CardContent>
                <ProgressGraph days={days} />
              </CardContent>
            </Card>
          </section>

          <section className="flex flex-col gap-3" aria-labelledby="doing-well">
            <h2 id="doing-well" className="font-heading text-lg font-medium">
              Doing well
            </h2>
            <p className="text-sm text-muted-foreground">
              Objectives at {percent(STRONG_MASTERY)} Mastery or more, with at least {STRONG_ATTEMPTS} Attempts.
            </p>
            {strong.length === 0 ? (
              <p>None yet. Keep practising.</p>
            ) : (
              <Card>
                <CardContent>
                  <ul className="flex flex-col divide-y">
                    {strong.map(({ domain, objective, mastery }) => (
                      <li key={objective.number} className="flex items-baseline gap-3 py-3 first:pt-0 last:pb-0">
                        <Badge variant="secondary" className="shrink-0 font-mono">
                          {objective.number}
                        </Badge>
                        <div className="flex flex-1 flex-col gap-1">
                          <Link
                            to={paths.domain(certification, exam, domain)}
                            className="underline-offset-4 hover:underline"
                          >
                            {objective.text}
                          </Link>
                          <span className="text-sm text-muted-foreground tabular-nums">Mastery {percent(mastery)}</span>
                        </div>
                      </li>
                    ))}
                  </ul>
                </CardContent>
              </Card>
            )}
          </section>
        </>
      )}
    </>
  )
}
