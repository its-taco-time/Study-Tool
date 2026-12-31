import type { Certification, Domain, Exam } from '@/content/library'
import { type PracticeScope, scopeSearch } from '@/practice/practiceScope'

export const paths = {
  home: () => '/',
  reports: () => '/reports',
  certification: (certification: Certification) => `/${encodeURIComponent(certification.id)}`,
  exam: (certification: Certification, exam: Exam) =>
    `${paths.certification(certification)}/${encodeURIComponent(exam.code)}`,
  domain: (certification: Certification, exam: Exam, domain: Domain) =>
    `${paths.exam(certification, exam)}/${encodeURIComponent(domain.number)}`,
  /** Practice on the Exam, or only on the Domains and Objectives in `scope`. */
  practice: (certification: Certification, exam: Exam, scope: PracticeScope = { domains: [], objectives: [] }) =>
    `${paths.exam(certification, exam)}/practice${scopeSearch(scope)}`,
  mockExam: (certification: Certification, exam: Exam) => `${paths.exam(certification, exam)}/mock-exam`,
  mockExamResult: (certification: Certification, exam: Exam, mockExamId: string) =>
    `${paths.mockExam(certification, exam)}/${encodeURIComponent(mockExamId)}`,
}
