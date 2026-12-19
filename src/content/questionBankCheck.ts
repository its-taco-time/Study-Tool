/**
 * The Question Bank check. It runs over every content file at build time,
 * and any problem fails the build.
 *
 * Keep this module free of browser and Vite APIs: the build runs it from vite.config.ts.
 */

import type { ExamFile } from './library'
import type { ChoiceOption, Question } from './questions'

export interface ContentProblem {
  /** The content file, as given to the check. */
  file: string
  /**
   * The Question the problem is in, if it is in one. A Question with no ID
   * is named by its position in the file, such as "#2".
   */
  questionId?: string
  /** The rule broken, in words. */
  rule: string
}

export function formatProblem(problem: ContentProblem): string {
  const where = problem.questionId ? `${problem.file}: Question ${problem.questionId}` : problem.file
  return `${where}: ${problem.rule}`
}

/** Question files sit in a `questions` folder inside an Exam's folder. */
const QUESTION_FILE = /^(.*\/)questions\/([^/]+)\.json$/

/**
 * Checks content files, keyed by path, with each file's raw text.
 * Returns every problem found; an empty list means the Question Bank is good.
 */
export function checkQuestionBank(files: Record<string, string>): ContentProblem[] {
  const problems: ContentProblem[] = []
  /** Where each Question ID was first seen. */
  const seenIds = new Map<string, string>()

  for (const [file, text] of Object.entries(files)) {
    const match = QUESTION_FILE.exec(file)
    if (!match) continue
    const fileObjective = match[2]!
    const addProblem = (rule: string, questionId?: string) => problems.push({ file, questionId, rule })

    const exam = readExam(files, `${match[1]}exam.json`)
    if (!exam) {
      addProblem(`is not in an Exam folder: ${match[1]}exam.json is missing or broken`)
      continue
    }

    let content: unknown
    try {
      content = JSON.parse(text)
    } catch (error) {
      addProblem(`is not valid JSON (${(error as Error).message})`)
      continue
    }
    if (!isRecord(content) || !Array.isArray(content.questions)) {
      addProblem('needs a "questions" list')
      continue
    }

    content.questions.forEach((raw: unknown, index) => {
      const questionId = isRecord(raw) && isText(raw.id) ? raw.id : `#${index + 1}`

      if (isRecord(raw) && isText(raw.id)) {
        const firstSeenIn = seenIds.get(raw.id)
        if (firstSeenIn) addProblem(`ID is already used in ${firstSeenIn}`, questionId)
        else seenIds.set(raw.id, file)
      }

      const shapeProblems = checkShape(raw)
      if (shapeProblems.length > 0) {
        for (const rule of shapeProblems) addProblem(rule, questionId)
        return
      }
      const question = raw as Question

      for (const rule of checkRules(question, exam, fileObjective)) addProblem(rule, questionId)
    })
  }

  return problems
}

/** Checks that a Question has every field its Interaction Type needs, of the right kind. */
function checkShape(question: unknown): string[] {
  if (!isRecord(question)) return ['must be an object']
  const problems: string[] = []

  if (!isText(question.id)) problems.push('needs an ID')
  if (!isText(question.objective)) problems.push('needs an Objective reference')
  if (!isText(question.prompt)) problems.push('needs a prompt')
  if (!isText(question.explanation)) problems.push('needs an explanation')

  if (question.type !== 'single-answer-choice' && question.type !== 'multiple-answer-choice') {
    problems.push(`has unknown Interaction Type ${JSON.stringify(question.type)}`)
    return problems
  }

  const options = question.options
  if (!Array.isArray(options) || options.length < 2 || !options.every(isOption)) {
    problems.push('needs a list of options, each with an ID and text')
  } else {
    const ids = new Set<string>()
    for (const option of options) {
      if (ids.has(option.id)) problems.push(`has more than one option with ID ${option.id}`)
      ids.add(option.id)
    }
  }

  if (question.type === 'single-answer-choice') {
    if (!isText(question.answer)) problems.push('needs an answer key naming one option')
  } else {
    const answer = question.answer
    if (!Array.isArray(answer) || answer.length === 0 || !answer.every(isText)) {
      problems.push('needs an answer key listing the correct options')
    }
    const choose = question.choose
    if (typeof choose !== 'number' || !Number.isInteger(choose) || choose < 2) {
      problems.push('needs a "Choose N" that is a whole number of 2 or more')
    }
  }

  return problems
}

/** Checks a well-shaped Question, from the file for `fileObjective`, against the content rules. */
function checkRules(question: Question, exam: ExamFile, fileObjective: string): string[] {
  const problems: string[] = []

  const objectives = exam.domains.flatMap((domain) => domain.objectives.map((objective) => objective.number))
  if (!objectives.includes(question.objective)) {
    problems.push(`refers to Objective ${question.objective}, which does not exist in Exam ${exam.code}`)
  } else if (question.objective !== fileObjective) {
    problems.push(`refers to Objective ${question.objective}, so it belongs in questions/${question.objective}.json`)
  }

  const correct = new Set(typeof question.answer === 'string' ? [question.answer] : question.answer)
  const optionIds = new Set(question.options.map((option) => option.id))

  const missing = [...correct].filter((id) => !optionIds.has(id))
  for (const id of missing) problems.push(`answer key refers to option ${id}, which does not exist`)

  if (question.type === 'multiple-answer-choice' && question.choose !== correct.size) {
    problems.push(`says "Choose ${question.choose}" but has ${correct.size} correct options`)
  }

  // With a broken answer key, which options are wrong is unknown.
  if (missing.length === 0) {
    for (const option of question.options) {
      if (!correct.has(option.id) && !isText(option.explanation)) {
        problems.push(`wrong option ${option.id} needs an explanation`)
      }
    }
  }

  return problems
}

function readExam(files: Record<string, string>, path: string): ExamFile | undefined {
  const text = files[path]
  if (text === undefined) return undefined
  try {
    const exam: unknown = JSON.parse(text)
    return isRecord(exam) && Array.isArray(exam.domains) ? (exam as unknown as ExamFile) : undefined
  } catch {
    return undefined
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

/** A string with something other than white space in it. */
function isText(value: unknown): value is string {
  return typeof value === 'string' && value.trim() !== ''
}

function isOption(value: unknown): value is ChoiceOption {
  return isRecord(value) && isText(value.id) && isText(value.text)
}
