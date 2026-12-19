import { Link } from 'react-router'
import { useLibrary } from '@/content/useLibrary'
import { LinkCard } from './LinkCard'
import { PageHeader } from './PageHeader'
import { paths } from './paths'

export function CertificationsScreen() {
  const { certifications } = useLibrary()
  return (
    <>
      <PageHeader trail={[]} title="Certifications" />
      <ul className="flex flex-col gap-3" aria-label="Certifications">
        {certifications.map((certification) => (
          <li key={certification.id}>
            <LinkCard
              to={paths.certification(certification)}
              title={certification.name}
              description={plural(certification.exams.length, 'Exam')}
            />
          </li>
        ))}
      </ul>
      <nav aria-label="More">
        <Link to={paths.reports()} className="text-sm text-muted-foreground underline-offset-4 hover:underline">
          Reports
        </Link>
      </nav>
    </>
  )
}

function plural(count: number, noun: string) {
  return `${count} ${noun}${count === 1 ? '' : 's'}`
}
