import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { findQuestion } from '@/content/library'
import { useExamQuestions } from '@/content/useExamQuestions'
import { useLibrary } from '@/content/useLibrary'
import type { Report } from '@/storage/learnerStore'
import { useReports } from '@/storage/useLearnerStore'
import { PageHeader } from './PageHeader'
import { trailTo } from './paths'
import { SavedDataUnavailable } from './SavedDataUnavailable'

/** The learner's Reports, so the Questions can be fixed in the Question Bank. */
export function ReportsScreen() {
  const library = useLibrary()
  /** The Reports are read when the screen opens, so that is when an export is from. */
  const [openedAt] = useState(() => new Date().toISOString())
  const { status, value: reports } = useReports()
  // A Report names only its Question, so finding the Question takes every Exam's.
  const outlines = library.certifications.flatMap((certification) => certification.exams)
  const questions = useExamQuestions(reports?.length ? outlines : [])
  const exams = outlines.flatMap((outline) => library.loadedExam(outline) ?? [])

  return (
    <>
      <PageHeader trail={trailTo()} title="Reports">
        <p className="text-sm text-muted-foreground">Questions you have Reported as wrong or unclear.</p>
      </PageHeader>

      {status === 'failed' && <SavedDataUnavailable>Try to close the app and open it again.</SavedDataUnavailable>}

      {reports === undefined ? null : reports.length === 0 ? (
        <p className="text-muted-foreground">You have not Reported any Questions.</p>
      ) : (
        <>
          <div>
            <Button asChild>
              <a href={exportHref(reports, openedAt)} download={`reports-${openedAt.slice(0, 10)}.json`}>
                Export Reports
              </a>
            </Button>
          </div>
          <ul className="flex flex-col gap-3" aria-label="Reports">
            {reports.map((report) => {
              const found = findQuestion(exams, report.questionId)
              return (
                <li key={report.id}>
                  <Card size="sm">
                    <CardContent className="flex flex-col gap-2">
                      <p className="font-medium">
                        {found?.question.prompt ??
                          {
                            ready: 'This Question is no longer in the Question Bank.',
                            loading: 'Loading…',
                            failed: 'This Question could not be loaded.',
                          }[questions]}
                      </p>
                      <p className="text-sm text-muted-foreground">
                        <code>{report.questionId}</code>
                        {found && ` · ${found.exam.code} Objective ${found.objective.number}`}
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
function exportHref(reports: Report[], exportedAt: string): string {
  const file = { exportedAt, reports }
  return `data:application/json;charset=utf-8,${encodeURIComponent(JSON.stringify(file, null, 2))}`
}
