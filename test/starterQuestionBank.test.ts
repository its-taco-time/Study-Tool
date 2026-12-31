import { expect, test } from 'vitest'
import { checkQuestionBank, formatProblem } from '@/content/questionBankCheck'
import type { ExamFile } from '@/content/library'
import type { Question } from '@/content/questions'

/** The real A+ Core 1 content files, as raw text keyed by path. */
const files = import.meta.glob<string>('/content/**/*.json', { eager: true, query: '?raw', import: 'default' })

const CORE_1_QUESTIONS = /^\/content\/comptia-a-plus\/220-1201\/questions\/[^/]+\.json$/

const core1Questions: Question[] = Object.entries(files)
  .filter(([path]) => CORE_1_QUESTIONS.test(path))
  .flatMap(([, text]) => (JSON.parse(text) as { questions: Question[] }).questions)

test('the shipped Question Bank passes the Question Bank check', () => {
  expect(checkQuestionBank(files).map(formatProblem)).toEqual([])
})

test('every A+ Core 1 Objective has Questions', () => {
  const exam = JSON.parse(files['/content/comptia-a-plus/220-1201/exam.json']!) as ExamFile
  const objectives = exam.domains.flatMap((domain) => domain.objectives.map((objective) => objective.number))
  const covered = new Set(core1Questions.map((question) => question.objective))

  expect(objectives.filter((objective) => !covered.has(objective))).toEqual([])
})

test('the A+ Core 1 Question Bank uses every Interaction Type the app has', () => {
  const types = new Set(core1Questions.map((question) => question.type))

  expect([...types].sort()).toEqual(['matching', 'multiple-answer-choice', 'ordering', 'performance-based', 'single-answer-choice'])
})
