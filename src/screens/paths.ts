import type { Certification, Domain, Exam } from '@/content/library'

export const paths = {
  home: () => '/',
  certification: (certification: Certification) => `/${encodeURIComponent(certification.id)}`,
  exam: (certification: Certification, exam: Exam) =>
    `${paths.certification(certification)}/${encodeURIComponent(exam.code)}`,
  domain: (certification: Certification, exam: Exam, domain: Domain) =>
    `${paths.exam(certification, exam)}/${encodeURIComponent(domain.number)}`,
}
