import { useParams } from 'react-router'
import { useRouteContent } from '@/content/useLibrary'
import { useMockExams } from '@/storage/useLearnerStore'
import { MockExamOutcome } from './MockExamOutcome'
import { NotFoundScreen } from './NotFoundScreen'
import { PageHeader } from './PageHeader'
import { paths } from './paths'

/** The result of a Mock Exam the learner took earlier, to review again. */
export function PastMockExamScreen() {
  const { certification, exam } = useRouteContent()
  const { mockExamId } = useParams()
  const { value: mockExams } = useMockExams()
  if (!certification || !exam) return <NotFoundScreen />
  if (!mockExams) return null

  const mockExam = mockExams.find((each) => each.id === mockExamId && each.examCode === exam.code)
  if (!mockExam) return <NotFoundScreen />

  return (
    <>
      <PageHeader
        trail={[
          { label: 'Certifications', to: paths.home() },
          { label: certification.name, to: paths.certification(certification) },
          { label: exam.name, to: paths.exam(certification, exam) },
          { label: 'Mock Exam', to: paths.mockExam(certification, exam) },
        ]}
        title={`Mock Exam on ${new Date(mockExam.finishedAt).toLocaleDateString()}`}
      />
      <MockExamOutcome
        exam={exam}
        doneTo={paths.mockExam(certification, exam)}
        questions={mockExam.questions}
        timedOut={mockExam.timedOut}
      />
    </>
  )
}
