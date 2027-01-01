/**
 * The Question Bank check. It runs over every content file at build time,
 * and any problem fails the build.
 *
 * Keep this module free of browser and Vite APIs: the build runs it from vite.config.ts.
 */

import { type ImageText, type InteractionCheck, interactionChecks } from './interactionChecks.ts'
import type { ExamFile } from './library'
import type { Interaction, Question } from './questions'
import { isCount, isPositive, isRecord, isText, isTextList } from './shapes.ts'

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

/** A Certification's file sits in its own folder. */
const CERTIFICATION_FILE = /^(.*\/)certification\.json$/
/** An Exam's file sits in a folder named after the exam code, inside its Certification's folder. */
const EXAM_FILE = /^.*\/([^/]+)\/exam\.json$/
/** Question files sit in a `questions` folder inside an Exam's folder. */
const QUESTION_FILE = /^(.*\/)questions\/([^/]+)\.json$/

/**
 * Checks content files, keyed by path, with each file's raw text.
 * Returns every problem found; an empty list means the Question Bank is good.
 */
export function checkQuestionBank(files: Record<string, string>): ContentProblem[] {
  return [...checkCertifications(files), ...checkExams(files), ...checkQuestions(files)]
}

function checkCertifications(files: Record<string, string>): ContentProblem[] {
  const problems: ContentProblem[] = []
  /** Where each Certification ID was first seen. */
  const seenIds = new Map<string, string>()

  for (const [file, text] of Object.entries(files)) {
    const folder = CERTIFICATION_FILE.exec(file)?.[1]
    if (folder === undefined) continue
    const addProblem = (rule: string) => problems.push({ file, rule })

    const { content, problem } = parse(text)
    if (problem) {
      addProblem(problem)
      continue
    }
    if (!isRecord(content)) {
      addProblem('must be an object')
      continue
    }

    if (!isText(content.id)) addProblem('needs an ID')
    else if (seenIds.has(content.id)) addProblem(`ID is already used in ${seenIds.get(content.id)}`)
    else seenIds.set(content.id, file)
    if (!isText(content.name)) addProblem('needs a name')

    if (!isTextList(content.exams)) {
      addProblem('needs a list of one or more Exam codes')
      continue
    }
    for (const code of repeated(content.exams)) addProblem(`lists Exam ${code} more than once`)
    for (const code of new Set(content.exams)) {
      const examFile = `${folder}${code}/exam.json`
      if (files[examFile] === undefined) addProblem(`lists Exam ${code}, but ${examFile} is missing`)
    }
  }

  return problems
}

function checkExams(files: Record<string, string>): ContentProblem[] {
  return Object.entries(files).flatMap(([file, text]) => {
    const folder = EXAM_FILE.exec(file)?.[1]
    if (folder === undefined) return []
    const { content, problem } = parse(text)
    return (problem ? [problem] : checkExam(content, folder)).map((rule) => ({ file, rule }))
  })
}

/** Checks the content of an exam.json in the folder named `folder`. */
function checkExam(exam: unknown, folder: string): string[] {
  if (!isRecord(exam)) return ['must be an object']
  const problems: string[] = []

  if (!isText(exam.code)) problems.push('needs a code')
  else if (exam.code !== folder) problems.push(`has code ${exam.code}, but its folder is ${folder}`)
  if (!isText(exam.name)) problems.push('needs a name')
  if (!isCount(exam.questionLimit)) problems.push('needs a Question limit that is a whole number above zero')
  if (!isCount(exam.timeLimitMinutes)) problems.push('needs a time limit in minutes that is a whole number above zero')

  const { scale, passMark } = exam
  if (!isRecord(scale) || !Number.isFinite(scale.min) || !Number.isFinite(scale.max) || scale.min! >= scale.max!) {
    problems.push('needs a scale with a min below its max')
  } else if (!Number.isFinite(passMark) || passMark! < scale.min! || passMark! > scale.max!) {
    problems.push('needs a pass mark on its scale')
  }

  if (!Array.isArray(exam.domains) || exam.domains.length === 0) return [...problems, 'needs a list of one or more Domains']
  const domains: unknown[] = exam.domains
  domains.forEach((domain, index) => {
    const name = isRecord(domain) && isText(domain.number) ? domain.number : `#${index + 1}`
    problems.push(...checkDomain(domain).map((rule) => `Domain ${name}: ${rule}`))
  })

  const numbered = domains.filter(isRecord)
  for (const number of repeated(numbered.map((domain) => domain.number).filter(isText))) {
    problems.push(`has more than one Domain with number ${number}`)
  }
  const objectives = numbered.flatMap((domain) => (Array.isArray(domain.objectives) ? domain.objectives : []))
  for (const number of repeated(objectives.filter(isObjective).map((objective) => objective.number))) {
    problems.push(`has more than one Objective with number ${number}`)
  }

  return problems
}

function checkDomain(domain: unknown): string[] {
  if (!isRecord(domain)) return ['must be an object']
  const problems: string[] = []
  if (!isText(domain.number)) problems.push('needs a number, as text')
  if (!isText(domain.name)) problems.push('needs a name')
  if (!isPositive(domain.weighting)) problems.push('needs a weighting above zero')
  const { objectives } = domain
  if (!Array.isArray(objectives) || objectives.length === 0 || !objectives.every(isObjective)) {
    problems.push('needs a list of Objectives, each with a number and text')
  }
  return problems
}

function isObjective(value: unknown): value is { number: string; text: string } {
  return isRecord(value) && isText(value.number) && isText(value.text)
}

function checkQuestions(files: Record<string, string>): ContentProblem[] {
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

    const { content, problem } = parse(text)
    if (problem) {
      addProblem(problem)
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

      const imageText = (src: string) => files[`${match[1]}${src}`]
      for (const rule of checkRules(question, exam, fileObjective, imageText)) addProblem(rule, questionId)
    })
  }

  return problems
}

/** Checks that a Question has every field its form needs, of the right kind. */
function checkShape(question: unknown): string[] {
  if (!isRecord(question)) return ['must be an object']
  const problems: string[] = []

  if (!isText(question.id)) problems.push('needs an ID')
  if (!isText(question.objective)) problems.push('needs an Objective reference')
  if (!isText(question.prompt)) problems.push('needs a prompt')
  if (!isText(question.explanation)) problems.push('needs an explanation')

  if (question.type === 'performance-based') problems.push(...checkTasksShape(question.tasks))
  else problems.push(...checkInteractionShape(question))

  return problems
}

/** Checks that there are Tasks, each with an ID, a prompt and every field its Interaction Type needs. */
function checkTasksShape(tasks: unknown): string[] {
  if (!Array.isArray(tasks) || tasks.length === 0) return ['needs a list of one or more Tasks']
  const problems: string[] = []
  const ids = new Set<string>()

  tasks.forEach((task: unknown, index) => {
    if (!isRecord(task)) {
      problems.push(`Task #${index + 1}: must be an object`)
      return
    }
    const taskProblems: string[] = []
    if (!isText(task.id)) taskProblems.push('needs an ID')
    else if (ids.has(task.id)) problems.push(`has more than one Task with ID ${task.id}`)
    else ids.add(task.id)
    if (!isText(task.prompt)) taskProblems.push('needs a prompt')
    taskProblems.push(...checkInteractionShape(task))

    const name = isText(task.id) ? task.id : `#${index + 1}`
    problems.push(...taskProblems.map((rule) => `Task ${name}: ${rule}`))
  })

  return problems
}

/** The checks for a Question or Task, by its `type`. Undefined if there is no such Interaction Type. */
function checksFor(type: unknown): InteractionCheck<Interaction> | undefined {
  if (typeof type !== 'string' || !Object.hasOwn(interactionChecks, type)) return undefined
  return interactionChecks[type as Interaction['type']] as InteractionCheck<Interaction>
}

/** Checks the fields that one Interaction Type needs, in a Question or a Task. */
function checkInteractionShape(question: Record<string, unknown>): string[] {
  const checks = checksFor(question.type)
  return checks ? checks.shape(question) : [`has unknown Interaction Type ${JSON.stringify(question.type)}`]
}

/** Checks a well-shaped Question, from the file for `fileObjective`, against the content rules. */
function checkRules(question: Question, exam: ExamFile, fileObjective: string, imageText: ImageText): string[] {
  const problems: string[] = []

  const objectives = exam.domains.flatMap((domain) => domain.objectives.map((objective) => objective.number))
  if (!objectives.includes(question.objective)) {
    problems.push(`refers to Objective ${question.objective}, which does not exist in Exam ${exam.code}`)
  } else if (question.objective !== fileObjective) {
    problems.push(`refers to Objective ${question.objective}, so it belongs in questions/${question.objective}.json`)
  }

  if (question.type === 'performance-based') {
    for (const task of question.tasks) problems.push(...checkAnswerKey(task, imageText).map((rule) => `Task ${task.id}: ${rule}`))
  } else {
    problems.push(...checkAnswerKey(question, imageText))
  }

  return problems
}

/** Checks the answer key of a well-shaped Question or Task. */
function checkAnswerKey(question: Interaction, imageText: ImageText): string[] {
  return checksFor(question.type)!.answerKey(question, imageText)
}

/** The Exam in a content file. Undefined if the file is missing or broken, which is reported as a problem of its own. */
function readExam(files: Record<string, string>, path: string): ExamFile | undefined {
  const text = files[path]
  if (text === undefined) return undefined
  const { content } = parse(text)
  const isUsable =
    isRecord(content) && Array.isArray(content.domains) && content.domains.every((domain) => checkDomain(domain).length === 0)
  return isUsable ? (content as unknown as ExamFile) : undefined
}

/** The content of a JSON file, or the problem with it. */
function parse(text: string): { content?: unknown; problem?: string } {
  try {
    return { content: JSON.parse(text) }
  } catch (error) {
    return { problem: `is not valid JSON (${(error as Error).message})` }
  }
}

/** The values that are in the list more than once, each given once. */
function repeated(values: string[]): string[] {
  return [...new Set(values.filter((value, index) => values.indexOf(value) !== index))]
}
