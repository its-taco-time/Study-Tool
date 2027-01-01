import type { Certification, DomainOutline, ExamOutline } from '@/content/library'
import { type PracticeScope, scopeSearch } from '@/practice/practiceScope'
import type { Crumb } from './PageHeader'

export const paths = {
  home: () => '/',
  reports: () => '/reports',
  certification: (certification: Certification) => `/${encodeURIComponent(certification.id)}`,
  exam: (certification: Certification, exam: ExamOutline) =>
    `${paths.certification(certification)}/${encodeURIComponent(exam.code)}`,
  domain: (certification: Certification, exam: ExamOutline, domain: DomainOutline) =>
    `${paths.exam(certification, exam)}/${encodeURIComponent(domain.number)}`,
  progress: (certification: Certification, exam: ExamOutline) => `${paths.exam(certification, exam)}/progress`,
  /** Practice on the Exam, or only on the Domains and Objectives in `scope`. */
  practice: (certification: Certification, exam: ExamOutline, scope: PracticeScope = { domains: [], objectives: [] }) =>
    `${paths.exam(certification, exam)}/practice${scopeSearch(scope)}`,
  mockExam: (certification: Certification, exam: ExamOutline) => `${paths.exam(certification, exam)}/mock-exam`,
  mockExamResult: (certification: Certification, exam: ExamOutline, mockExamId: string) =>
    `${paths.mockExam(certification, exam)}/${encodeURIComponent(mockExamId)}`,
}

/** The trail from the start screen down to the Certification or Exam given, for the page header. */
export function trailTo(certification?: Certification, exam?: ExamOutline): Crumb[] {
  const trail = [{ label: 'Certifications', to: paths.home() }]
  if (certification) trail.push({ label: certification.name, to: paths.certification(certification) })
  if (certification && exam) trail.push({ label: exam.name, to: paths.exam(certification, exam) })
  return trail
}
