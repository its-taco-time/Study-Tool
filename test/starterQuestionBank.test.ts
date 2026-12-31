import { expect, test } from 'vitest'
import { checkQuestionBank, formatProblem } from '@/content/questionBankCheck'
import type { ExamFile } from '@/content/library'
import type { Question } from '@/content/questions'

/** The real content files, with their images, as raw text keyed by path. */
const files = import.meta.glob<string>('/content/**/*.{json,svg}', { eager: true, query: '?raw', import: 'default' })

const CORE_1 = '220-1201'
const CORE_2 = '220-1202'
const CHOICE_AND_DRAG_TYPES = ['matching', 'multiple-answer-choice', 'ordering', 'single-answer-choice']

function questionsIn(examCode: string): Question[] {
  const folder = `/content/comptia-a-plus/${examCode}/questions/`
  return Object.entries(files)
    .filter(([path]) => path.startsWith(folder))
    .flatMap(([, text]) => (JSON.parse(text) as { questions: Question[] }).questions)
}

test('the shipped Question Bank passes the Question Bank check', () => {
  expect(checkQuestionBank(files).map(formatProblem)).toEqual([])
})

test.each([CORE_1, CORE_2])('every Objective in A+ %s has Questions', (examCode) => {
  const exam = JSON.parse(files[`/content/comptia-a-plus/${examCode}/exam.json`]!) as ExamFile
  const objectives = exam.domains.flatMap((domain) => domain.objectives.map((objective) => objective.number))
  const covered = new Set(questionsIn(examCode).map((question) => question.objective))

  expect(objectives.filter((objective) => !covered.has(objective))).toEqual([])
})

test.each([
  [CORE_1, [...CHOICE_AND_DRAG_TYPES, 'performance-based']],
  [CORE_2, CHOICE_AND_DRAG_TYPES],
])('the A+ %s Question Bank uses every Interaction Type it should', (examCode, expected) => {
  const types = new Set(questionsIn(examCode).map((question) => question.type))

  // Other types may be there too, so that adding one never breaks this test.
  expect([...types]).toEqual(expect.arrayContaining(expected))
})
