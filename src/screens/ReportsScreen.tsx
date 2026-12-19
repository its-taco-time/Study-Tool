import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import type { Library } from '@/content/library'
import type { Question } from '@/content/questions'
import { useLibrary } from '@/content/useLibrary'
import type { Report } from '@/storage/learnerStore'
import { useReports } from '@/storage/useLearnerStore'
import { PageHeader } from './PageHeader'
import { paths } from './paths'

/** The learner's Reports, so the Questions can be fixed in the Question Bank. */
export function ReportsScreen() {
  const library = useLibrary()
  const reports = useReports()

  return (
    <>
      <PageHeader trail={[{ label: 'Certifications', to: paths.home() }]} title="Reports">
        <p className="text-sm text-muted-foreground">Questions you have Reported as wrong or unclear.</p>
      </PageHeader>

      {reports === undefined ? null : reports.length === 0 ? (
        <p className="text-muted-foreground">You have not Reported any Questions.</p>
      ) : (
        <>
          <div>
            <Button asChild>
              <a href={exportHref(reports)} download={`reports-${new Date().toISOString().slice(0, 10)}.json`}>
                Export Reports
              </a>
            </Button>
          </div>
          <ul className="flex flex-col gap-3" aria-label="Reports">
            {reports.map((report) => {
              const found = findQuestion(library, report.questionId)
              return (
                <li key={report.id}>
                  <Card size="sm">
                    <CardContent className="flex flex-col gap-2">
                      <p className="font-medium">{found?.question.prompt ?? 'This Question is no longer in the Question Bank.'}</p>
                      <p className="text-sm text-muted-foreground">
                        <code>{report.questionId}</code>
                        {found && ` · ${found.examCode} Objective ${found.objectiveNumber}`}
                      </p>
                      <p className="whitespace-pre-wrap">{report.note}</p>
                      <p className="text-xs text-muted-foreground">
                        <time dateTime={report.reportedAt}>{new Date(report.reportedAt).toLocaleString()}</time>
                      </p>
                    </CardContent>
                  </Card>
                </li>
              )
            })}
          </ul>
        </>
      )}
    </>
  )
}

/**
 * The Reports as a JSON file, built in the page so export works offline.
 * The maintainer uses it to fix the Questions in the repo (ADR-0002).
 */
function exportHref(reports: Report[]): string {
  const file = { exportedAt: new Date().toISOString(), reports }
  return `data:application/json;charset=utf-8,${encodeURIComponent(JSON.stringify(file, null, 2))}`
}

function findQuestion(
  library: Library,
  questionId: string,
): { question: Question; examCode: string; objectiveNumber: string } | undefined {
  for (const certification of library.certifications)
    for (const exam of certification.exams)
      for (const domain of exam.domains)
        for (const objective of domain.objectives) {
          const question = objective.questions.find((q) => q.id === questionId)
          if (question) return { question, examCode: exam.code, objectiveNumber: objective.number }
        }
  return undefined
}
