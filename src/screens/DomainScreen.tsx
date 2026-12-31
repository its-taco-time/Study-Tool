import { Link } from 'react-router'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { useRouteContent } from '@/content/useLibrary'
import { practisableQuestions } from '@/interactions'
import { domainProgress, objectiveProgress } from '@/progress/progress'
import { useAttempts } from '@/storage/useLearnerStore'
import { NotFoundScreen } from './NotFoundScreen'
import { PageHeader } from './PageHeader'
import type { PracticeLinkState } from './PracticeScreen'
import { paths } from './paths'
import { ProgressSummary } from './ProgressSummary'

export function DomainScreen() {
  const { certification, exam, domain } = useRouteContent()
  const { value: attempts } = useAttempts()
  if (!certification || !exam || !domain) return <NotFoundScreen />
  const returnHere: PracticeLinkState = { returnTo: paths.domain(certification, exam, domain) }

  return (
    <>
      <PageHeader
        trail={[
          { label: 'Certifications', to: paths.home() },
          { label: certification.name, to: paths.certification(certification) },
          { label: exam.name, to: paths.exam(certification, exam) },
        ]}
        title={`${domain.number} ${domain.name}`}
      >
        <p className="text-sm text-muted-foreground">{domain.weighting}% of the Exam</p>
        <section aria-label="Domain progress">
          {attempts && <ProgressSummary progress={domainProgress(domain, attempts)} />}
        </section>
        {domain.objectives.some((objective) => practisableQuestions(objective).length > 0) && (
          <Button asChild className="self-start">
            <Link to={paths.practice(certification, exam, { domains: [domain.number], objectives: [] })} state={returnHere}>
              Practise this Domain
            </Link>
          </Button>
        )}
      </PageHeader>

      <Card>
        <CardContent>
          <ul className="flex flex-col divide-y" aria-label="Objectives">
            {domain.objectives.map((objective) => (
              <li key={objective.number} className="flex items-baseline gap-3 py-3 first:pt-0 last:pb-0">
                <Badge variant="secondary" className="shrink-0 font-mono">{objective.number}</Badge>
                <div className="flex flex-1 flex-col gap-1">
                  <span>{objective.text}</span>
                  {attempts && <ProgressSummary progress={objectiveProgress(objective, attempts)} />}
                </div>
                {practisableQuestions(objective).length > 0 && (
                  <Button asChild variant="outline" size="sm" className="shrink-0 self-center">
                    <Link
                      to={paths.practice(certification, exam, { domains: [], objectives: [objective.number] })}
                      state={returnHere}
                      aria-label={`Practise ${objective.number}`}
                    >
                      Practise
                    </Link>
                  </Button>
                )}
              </li>
            ))}
          </ul>
        </CardContent>
      </Card>
    </>
  )
}
