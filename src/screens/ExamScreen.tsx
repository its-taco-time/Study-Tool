import { Link } from 'react-router'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { useRouteContent } from '@/content/useLibrary'
import { domainProgress, examProgress } from '@/progress/progress'
import { useAttempts } from '@/storage/useLearnerStore'
import { LinkCard } from './LinkCard'
import { NotFoundScreen } from './NotFoundScreen'
import { PageHeader } from './PageHeader'
import { PracticeScopePicker } from './PracticeScopePicker'
import { ReviewSection } from './ReviewSection'
import { paths, trailTo } from './paths'
import { ProgressSummary } from './ProgressSummary'

export function ExamScreen() {
  const { certification, exam } = useRouteContent()
  const { value: attempts } = useAttempts()
  if (!certification || !exam) return <NotFoundScreen />

  return (
    <>
      <PageHeader trail={trailTo(certification)} title={exam.name}>
        <ul className="flex flex-wrap gap-2" aria-label="Exam facts">
          <li>
            <Badge>{exam.code}</Badge>
          </li>
          <li>
            <Badge variant="outline">{exam.questionLimit} Questions</Badge>
          </li>
          <li>
            <Badge variant="outline">{exam.timeLimitMinutes} minutes</Badge>
          </li>
          <li>
            <Badge variant="outline">
              Pass mark {exam.passMark} (scale {exam.scale.min}–{exam.scale.max})
            </Badge>
          </li>
        </ul>
        <section aria-label="Exam progress">
          {attempts && <ProgressSummary progress={examProgress(exam, attempts)} />}
        </section>
        <div className="flex flex-wrap gap-2">
          <Button asChild>
            <Link to={paths.mockExam(certification, exam)}>Mock Exam</Link>
          </Button>
          <Button asChild variant="outline">
            <Link to={paths.progress(certification, exam)}>Progress</Link>
          </Button>
        </div>
      </PageHeader>

      {attempts && <ReviewSection certification={certification} exam={exam} attempts={attempts} />}

      <section className="flex flex-col gap-3">
        <h2 className="font-heading text-lg font-medium">Domains</h2>
        <ul className="flex flex-col gap-3" aria-label="Domains">
          {exam.domains.map((domain) => (
            <li key={domain.number}>
              <LinkCard
                to={paths.domain(certification, exam, domain)}
                title={domain.name}
                description={attempts && <ProgressSummary progress={domainProgress(domain, attempts)} />}
                leading={
                  <Badge variant="secondary" className="font-mono">
                    {domain.number}
                  </Badge>
                }
                trailing={<span className="text-sm font-medium tabular-nums">{domain.weighting}%</span>}
              />
            </li>
          ))}
        </ul>
      </section>

      <PracticeScopePicker certification={certification} exam={exam} />
    </>
  )
}
