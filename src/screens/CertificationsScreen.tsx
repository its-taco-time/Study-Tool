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
    </>
  )
}

function plural(count: number, noun: string) {
  return `${count} ${noun}${count === 1 ? '' : 's'}`
}
