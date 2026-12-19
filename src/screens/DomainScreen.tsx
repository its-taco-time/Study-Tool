import { Link } from 'react-router'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { useRouteContent } from '@/content/useLibrary'
import { practisableQuestions } from './PracticeScreen'
import { NotFoundScreen } from './NotFoundScreen'
import { PageHeader } from './PageHeader'
import { paths } from './paths'

export function DomainScreen() {
  const { certification, exam, domain } = useRouteContent()
  if (!certification || !exam || !domain) return <NotFoundScreen />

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
      </PageHeader>

      <Card>
        <CardContent>
          <ul className="flex flex-col divide-y" aria-label="Objectives">
            {domain.objectives.map((objective) => (
              <li key={objective.number} className="flex items-baseline gap-3 py-3 first:pt-0 last:pb-0">
                <Badge variant="secondary" className="shrink-0 font-mono">{objective.number}</Badge>
                <span className="flex-1">{objective.text}</span>
                {practisableQuestions(objective).length > 0 && (
                  <Button asChild variant="outline" size="sm" className="shrink-0 self-center">
                    <Link to={paths.practice(certification, exam, domain, objective)} aria-label={`Practise ${objective.number}`}>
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
