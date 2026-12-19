import { expect, test } from 'vitest'
import { checkQuestionBank, formatProblem } from '@/content/questionBankCheck'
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

test('the A+ Core 1 Question Bank covers at least 5 Objectives across at least 3 Domains', () => {
  const objectives = new Set(core1Questions.map((question) => question.objective))
  const domains = new Set([...objectives].map((objective) => objective.split('.')[0]))

  expect(objectives.size).toBeGreaterThanOrEqual(5)
  expect(domains.size).toBeGreaterThanOrEqual(3)
})

test('the A+ Core 1 Question Bank has both single-answer and multiple-answer choice Questions', () => {
  const types = new Set(core1Questions.map((question) => question.type))

  expect(types).toContain('single-answer-choice')
  expect(types).toContain('multiple-answer-choice')
})
