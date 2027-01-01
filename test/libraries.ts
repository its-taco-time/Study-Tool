import { type Exam, type LoadedLibrary, loadedLibrary } from '@/content/library'
import type { Question } from '@/content/questions'

/** Content for tests that need Questions of their own, in place of the files in test/content. */

/** A Library with one Exam, which has one Domain with one Objective, 1.1, that holds the Questions given. */
export function libraryWith(
  names: { certification: string; exam: string; domain: string },
  questions: Question[],
): LoadedLibrary {
  const exam: Exam = {
    code: 'SUB-100',
    name: names.exam,
    questionLimit: questions.length,
    timeLimitMinutes: 90,
    passMark: 500,
    scale: { min: 100, max: 900 },
    domains: [
      {
        number: '1.0',
        name: names.domain,
        weighting: 100,
        objectives: [{ number: '1.1', text: `Explain ${names.domain}`, questions }],
      },
    ],
  }
  return loadedLibrary([{ id: 'subject', name: names.certification, exams: [exam] }])
}

/** A single-answer choice Question with the options "Right", which is correct, and "Wrong". */
export function rightOrWrong(id: string, prompt: string): Extract<Question, { type: 'single-answer-choice' }> {
  return {
    id,
    objective: '1.1',
    type: 'single-answer-choice',
    prompt,
    explanation: `Why: ${prompt}`,
    options: [
      { id: 'right', text: 'Right' },
      { id: 'wrong', text: 'Wrong', explanation: 'It is wrong.' },
    ],
    answer: 'right',
  }
}
