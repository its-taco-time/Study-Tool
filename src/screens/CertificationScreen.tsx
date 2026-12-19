import { Badge } from '@/components/ui/badge'
import { useRouteContent } from '@/content/useLibrary'
import { LinkCard } from './LinkCard'
import { NotFoundScreen } from './NotFoundScreen'
import { PageHeader } from './PageHeader'
import { paths } from './paths'

export function CertificationScreen() {
  const { certification } = useRouteContent()
  if (!certification) return <NotFoundScreen />

  return (
    <>
      <PageHeader trail={[{ label: 'Certifications', to: paths.home() }]} title={certification.name} />
      <ul className="flex flex-col gap-3" aria-label="Exams">
        {certification.exams.map((exam) => (
          <li key={exam.code}>
            <LinkCard
              to={paths.exam(certification, exam)}
              title={exam.name}
              trailing={<Badge variant="secondary">{exam.code}</Badge>}
            />
          </li>
        ))}
      </ul>
    </>
  )
}
