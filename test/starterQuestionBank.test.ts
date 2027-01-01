import { expect, test } from 'vitest'
import { checkQuestionBank, formatProblem } from '@/content/questionBankCheck'
import type { ExamOutline } from '@/content/library'
import type { Question } from '@/content/questions'

/** The real content files, with their images, as raw text keyed by path. */
const files = import.meta.glob<string>('/content/**/*.{json,svg}', { eager: true, query: '?raw', import: 'default' })

/** Every shipped Exam, as the folder that holds it, such as "comptia-a-plus/220-1201". */
const examFolders = Object.entries(files).flatMap(([path, text]) => {
  const certification = /^\/content\/([^/]+)\/certification\.json$/.exec(path)?.[1]
  return certification
    ? (JSON.parse(text) as { exams: string[] }).exams.map((examCode) => `${certification}/${examCode}`)
    : []
})

function questionsIn(examFolder: string): Question[] {
  const folder = `/content/${examFolder}/questions/`
  return Object.entries(files)
    .filter(([path]) => path.startsWith(folder))
    .flatMap(([, text]) => (JSON.parse(text) as { questions: Question[] }).questions)
}

test('the shipped Question Bank passes the Question Bank check', () => {
  expect(checkQuestionBank(files).map(formatProblem)).toEqual([])
})

test.each(examFolders)('every Objective in %s has Questions', (examFolder) => {
  const exam = JSON.parse(files[`/content/${examFolder}/exam.json`]!) as ExamOutline
  const objectives = exam.domains.flatMap((domain) => domain.objectives.map((objective) => objective.number))
  const covered = new Set(questionsIn(examFolder).map((question) => question.objective))

  expect(objectives.filter((objective) => !covered.has(objective))).toEqual([])
})

test.each(examFolders)('the %s Question Bank uses every choice and drag-and-drop Interaction Type', (examFolder) => {
  const types = new Set(questionsIn(examFolder).map((question) => question.type))

  // Other types may be there too, so that adding one never breaks this test.
  expect([...types]).toEqual(
    expect.arrayContaining(['matching', 'multiple-answer-choice', 'ordering', 'single-answer-choice']),
  )
})

test('the A+ Core 1 Question Bank uses every Interaction Type', () => {
  const types = new Set(questionsIn('comptia-a-plus/220-1201').map((question) => question.type))

  expect([...types].sort()).toEqual([
    'hotspot',
    'matching',
    'multiple-answer-choice',
    'ordering',
    'performance-based',
    'simulated-config-form',
    'simulated-terminal',
    'single-answer-choice',
  ])
})
