import type { Certification, Domain, Exam, Objective } from '@/content/library'

export const paths = {
  home: () => '/',
  reports: () => '/reports',
  certification: (certification: Certification) => `/${encodeURIComponent(certification.id)}`,
  exam: (certification: Certification, exam: Exam) =>
    `${paths.certification(certification)}/${encodeURIComponent(exam.code)}`,
  domain: (certification: Certification, exam: Exam, domain: Domain) =>
    `${paths.exam(certification, exam)}/${encodeURIComponent(domain.number)}`,
  practice: (certification: Certification, exam: Exam, domain: Domain, objective: Objective) =>
    `${paths.domain(certification, exam, domain)}/${encodeURIComponent(objective.number)}/practice`,
}
