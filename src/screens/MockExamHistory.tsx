import { Badge } from '@/components/ui/badge'
import type { Certification, ExamOutline } from '@/content/library'
import { mockExamResult, percentage } from '@/mockExam/mockExam'
import { useMockExams } from '@/storage/useLearnerStore'
import { LinkCard } from './LinkCard'
import { paths } from './paths'

/** The learner's results for one Exam, newest first. Each opens for review. */
export function MockExamHistory({ certification, exam }: { certification: Certification; exam: ExamOutline }) {
  const { value: mockExams } = useMockExams()
  if (!mockExams) return null
  const ofExam = mockExams.filter((mockExam) => mockExam.examCode === exam.code).reverse()

  return (
    <section className="flex flex-col gap-3">
      <h2 id="past-results" className="font-heading text-lg font-medium">
        Past results
      </h2>
      {ofExam.length === 0 ? (
        <p className="text-muted-foreground">You have not finished a Mock Exam for {exam.name} yet.</p>
      ) : (
        <ul className="flex flex-col gap-3" aria-labelledby="past-results">
          {ofExam.map((mockExam) => {
            const { pointsEarned, pointsAvailable, scaledScore, passed } = mockExamResult(exam, mockExam.questions)
            return (
              <li key={mockExam.id}>
                <LinkCard
                  to={paths.mockExamResult(certification, exam, mockExam.id)}
                  title={percentage(pointsEarned, pointsAvailable)}
                  description={
                    <>
                      {mockExam.harderOnly && 'Harder Questions only · '}
                      Estimated score: {scaledScore} ·{' '}
                      <time dateTime={mockExam.finishedAt}>{new Date(mockExam.finishedAt).toLocaleString()}</time>
                    </>
                  }
                  trailing={<Badge variant={passed ? 'default' : 'destructive'}>{passed ? 'Pass' : 'Fail'}</Badge>}
                />
              </li>
            )
          })}
        </ul>
      )}
    </section>
  )
}
