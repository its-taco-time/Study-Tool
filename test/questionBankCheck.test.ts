import { expect, test } from 'vitest'
import { checkQuestionBank, formatProblem } from '@/content/questionBankCheck'
import certification from './content/example-certification/certification.json'
import exam from './content/example-certification/EXM-100/exam.json'

const QUESTIONS_1_1 = 'content/example-certification/EXM-100/questions/1.1.json'

function singleAnswer(overrides: Record<string, unknown> = {}) {
  return {
    id: 'exm-100-1.1-001',
    objective: '1.1',
    type: 'single-answer-choice',
    prompt: 'What does a widget do?',
    options: [
      { id: 'a', text: 'It widgets', },
      { id: 'b', text: 'It gadgets', explanation: 'Gadgets are a different thing.' },
      { id: 'c', text: 'Nothing', explanation: 'Widgets do something.' },
    ],
    answer: 'a',
    explanation: 'Widgets widget.',
    ...overrides,
  }
}

function multipleAnswer(overrides: Record<string, unknown> = {}) {
  return {
    id: 'exm-100-1.1-002',
    objective: '1.1',
    type: 'multiple-answer-choice',
    prompt: 'Which TWO are parts of a widget?',
    choose: 2,
    options: [
      { id: 'a', text: 'A sprocket' },
      { id: 'b', text: 'A flange' },
      { id: 'c', text: 'A gizmo', explanation: 'Gizmos belong to gadgets.' },
      { id: 'd', text: 'A doohickey', explanation: 'Doohickeys are not real.' },
    ],
    answer: ['a', 'b'],
    explanation: 'Widgets are made of sprockets and flanges.',
    ...overrides,
  }
}

/** Content files as the build reads them: path → raw text. */
function contentWith(questionFiles: Record<string, unknown>): Record<string, string> {
  const files: Record<string, string> = {
    'content/example-certification/certification.json': JSON.stringify(certification),
    'content/example-certification/EXM-100/exam.json': JSON.stringify(exam),
  }
  for (const [path, content] of Object.entries(questionFiles)) {
    files[path] = typeof content === 'string' ? content : JSON.stringify(content)
  }
  return files
}

function messages(files: Record<string, string>): string[] {
  return checkQuestionBank(files).map(formatProblem)
}

test('accepts well-formed single-answer and multiple-answer choice Questions', () => {
  const files = contentWith({ [QUESTIONS_1_1]: { questions: [singleAnswer(), multipleAnswer()] } })
  expect(checkQuestionBank(files)).toEqual([])
})

test('rejects a Question with no explanation', () => {
  const files = contentWith({ [QUESTIONS_1_1]: { questions: [singleAnswer({ explanation: undefined })] } })
  expect(messages(files)).toEqual([
    `${QUESTIONS_1_1}: Question exm-100-1.1-001: needs an explanation`,
  ])
})

test('rejects a choice Question with a wrong option that has no explanation', () => {
  const question = multipleAnswer()
  const files = contentWith({
    [QUESTIONS_1_1]: {
      questions: [{ ...question, options: [...question.options.slice(0, 3), { id: 'd', text: 'A doohickey' }] }],
    },
  })
  expect(messages(files)).toEqual([
    `${QUESTIONS_1_1}: Question exm-100-1.1-002: wrong option d needs an explanation`,
  ])
})

test('rejects answer keys that refer to options that do not exist', () => {
  const files = contentWith({
    [QUESTIONS_1_1]: {
      questions: [singleAnswer({ answer: 'z' }), multipleAnswer({ answer: ['a', 'y'], choose: 2 })],
    },
  })
  expect(messages(files)).toEqual([
    `${QUESTIONS_1_1}: Question exm-100-1.1-001: answer key refers to option z, which does not exist`,
    `${QUESTIONS_1_1}: Question exm-100-1.1-002: answer key refers to option y, which does not exist`,
  ])
})

test('rejects a multiple-answer choice Question whose "Choose N" is not its number of correct options', () => {
  const files = contentWith({ [QUESTIONS_1_1]: { questions: [multipleAnswer({ choose: 3 })] } })
  expect(messages(files)).toEqual([
    `${QUESTIONS_1_1}: Question exm-100-1.1-002: says "Choose 3" but has 2 correct options`,
  ])
})

test('rejects a Question tagged to an Objective that does not exist in its Exam', () => {
  const files = contentWith({
    'content/example-certification/EXM-100/questions/9.9.json': { questions: [singleAnswer({ objective: '9.9' })] },
  })
  expect(messages(files)).toEqual([
    'content/example-certification/EXM-100/questions/9.9.json: Question exm-100-1.1-001: refers to Objective 9.9, which does not exist in Exam EXM-100',
  ])
})

test('rejects duplicate Question IDs, even across files', () => {
  const QUESTIONS_1_2 = 'content/example-certification/EXM-100/questions/1.2.json'
  const files = contentWith({
    [QUESTIONS_1_1]: { questions: [singleAnswer()] },
    [QUESTIONS_1_2]: { questions: [multipleAnswer({ id: 'exm-100-1.1-001', objective: '1.2' })] },
  })
  expect(messages(files)).toEqual([
    `${QUESTIONS_1_2}: Question exm-100-1.1-001: ID is already used in ${QUESTIONS_1_1}`,
  ])
})

test('rejects a Question file that is not valid JSON', () => {
  const files = contentWith({ [QUESTIONS_1_1]: '{ "questions": [' })
  const problems = messages(files)
  expect(problems).toHaveLength(1)
  expect(problems[0]).toMatch(new RegExp(`^${QUESTIONS_1_1}: is not valid JSON`))
})

test('rejects a Question file with no list of Questions', () => {
  const files = contentWith({ [QUESTIONS_1_1]: { question: [singleAnswer()] } })
  expect(messages(files)).toEqual([`${QUESTIONS_1_1}: needs a "questions" list`])
})

test.each([
  ['an ID', singleAnswer({ id: undefined }), 'Question #1: needs an ID'],
  ['an Objective reference', singleAnswer({ objective: undefined }), 'Question exm-100-1.1-001: needs an Objective reference'],
  ['a known Interaction Type', singleAnswer({ type: 'essay' }), 'Question exm-100-1.1-001: has unknown Interaction Type "essay"'],
  ['a prompt', singleAnswer({ prompt: '' }), 'Question exm-100-1.1-001: needs a prompt'],
  ['options', singleAnswer({ options: undefined }), 'Question exm-100-1.1-001: needs a list of options, each with an ID and text'],
  [
    'options with text',
    singleAnswer({ options: [{ id: 'a' }, { id: 'b', text: 'B', explanation: 'No.' }] }),
    'Question exm-100-1.1-001: needs a list of options, each with an ID and text',
  ],
  [
    'unique option IDs',
    singleAnswer({ options: [{ id: 'a', text: 'A' }, { id: 'a', text: 'Also A', explanation: 'No.' }] }),
    'Question exm-100-1.1-001: has more than one option with ID a',
  ],
  ['a single answer key', singleAnswer({ answer: ['a'] }), 'Question exm-100-1.1-001: needs an answer key naming one option'],
  ['a list answer key', multipleAnswer({ answer: 'a' }), 'Question exm-100-1.1-002: needs an answer key listing the correct options'],
  ['a "Choose N"', multipleAnswer({ choose: undefined }), 'Question exm-100-1.1-002: needs a "Choose N" that is a whole number of 2 or more'],
])('rejects a Question without %s', (_, question, expected) => {
  const files = contentWith({ [QUESTIONS_1_1]: { questions: [question] } })
  expect(messages(files)).toEqual([`${QUESTIONS_1_1}: ${expected}`])
})

test("rejects a Question that is not in its Objective's file", () => {
  const files = contentWith({ [QUESTIONS_1_1]: { questions: [singleAnswer({ objective: '1.2' })] } })
  expect(messages(files)).toEqual([
    `${QUESTIONS_1_1}: Question exm-100-1.1-001: refers to Objective 1.2, so it belongs in questions/1.2.json`,
  ])
})

test('rejects a Question file that is not in an Exam folder', () => {
  const file = 'content/example-certification/EXM-999/questions/1.1.json'
  const files = contentWith({ [file]: { questions: [singleAnswer()] } })
  expect(messages(files)).toEqual([
    `${file}: is not in an Exam folder: content/example-certification/EXM-999/exam.json is missing or broken`,
  ])
})

test('reports a duplicate ID even when the Question has other problems', () => {
  const files = contentWith({ [QUESTIONS_1_1]: { questions: [singleAnswer(), singleAnswer({ prompt: '' })] } })
  expect(messages(files)).toEqual([
    `${QUESTIONS_1_1}: Question exm-100-1.1-001: ID is already used in ${QUESTIONS_1_1}`,
    `${QUESTIONS_1_1}: Question exm-100-1.1-001: needs a prompt`,
  ])
})
