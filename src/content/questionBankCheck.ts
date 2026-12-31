/**
 * The Question Bank check. It runs over every content file at build time,
 * and any problem fails the build.
 *
 * Keep this module free of browser and Vite APIs: the build runs it from vite.config.ts.
 */

import { initialValue, isCorrect } from './configSettings.ts'
import type { ExamFile } from './library'
import type {
  ConfigField,
  ConfigSetting,
  Hotspot,
  HotspotRegion,
  Interaction,
  Matching,
  MatchingPair,
  MultipleAnswerChoice,
  Ordering,
  Question,
  SimulatedConfigForm,
  SimulatedTerminal,
  SingleAnswerChoice,
  TerminalCommand,
  TerminalGoal,
} from './questions'
import { terminalShells } from './terminalScript.ts'

const INTERACTION_TYPES: Interaction['type'][] = [
  'single-answer-choice',
  'multiple-answer-choice',
  'matching',
  'ordering',
  'hotspot',
  'simulated-terminal',
  'simulated-config-form',
]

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

/** Checks the fields that one Interaction Type needs, in a Question or a Task. */
function checkInteractionShape(question: Record<string, unknown>): string[] {
  const problems: string[] = []

  if (!INTERACTION_TYPES.includes(question.type as Interaction['type'])) {
    problems.push(`has unknown Interaction Type ${JSON.stringify(question.type)}`)
    return problems
  }

  if (question.type === 'ordering') {
    problems.push(...checkEntries(question.items, 'item'))
    const answer = question.answer
    if (!Array.isArray(answer) || answer.length === 0 || !answer.every(isText)) {
      problems.push('needs an answer key listing the items in the correct order')
    }
    return problems
  }

  if (question.type === 'hotspot') {
    if (!isImage(question.image)) {
      problems.push('needs an image with a file, a description, and a width and height in whole numbers')
    }
    const regions = question.regions
    if (!Array.isArray(regions) || regions.length === 0 || !regions.every(isRegion)) {
      problems.push('needs a list of regions, each with an ID, text, and a position and size in whole numbers')
    } else {
      problems.push(...checkUniqueIds(regions, 'region'))
    }
    return problems
  }
  if (question.type === 'simulated-terminal') return checkTerminalShape(question)

  if (question.type === 'simulated-config-form') {
    if (!isText(question.title)) problems.push('needs a title')
    problems.push(...checkFieldsShape(question.fields))
    const answer = question.answer
    if (!Array.isArray(answer) || answer.length === 0 || !answer.every(isSetting)) {
      problems.push('needs an answer key listing settings, each with a field and its correct value')
    }
    return problems
  }

  problems.push(...checkEntries(question.options, 'option'))

  if (question.type === 'single-answer-choice') {
    if (!isText(question.answer)) problems.push('needs an answer key naming one option')
  } else if (question.type === 'multiple-answer-choice') {
    const answer = question.answer
    if (!Array.isArray(answer) || answer.length === 0 || !answer.every(isText)) {
      problems.push('needs an answer key listing the correct options')
    }
    const choose = question.choose
    if (typeof choose !== 'number' || !Number.isInteger(choose) || choose < 2) {
      problems.push('needs a "Choose N" that is a whole number of 2 or more')
    }
  } else {
    problems.push(...checkEntries(question.targets, 'target'))
    const answer = question.answer
    if (!Array.isArray(answer) || answer.length === 0 || !answer.every(isPair)) {
      problems.push('needs an answer key listing pairs, each with a target and an option')
    }
  }

  return problems
}

/** The raw text of an image file, by its path from the Exam's folder. Undefined if there is no such file. */
type ImageText = (src: string) => string | undefined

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
  if (question.type === 'matching') return checkPairs(question)
  if (question.type === 'ordering') return checkOrder(question)
  if (question.type === 'hotspot') return [...checkImageFile(question, imageText), ...checkRegions(question)]
  if (question.type === 'simulated-terminal') return checkTerminalScript(question)
  if (question.type === 'simulated-config-form') return checkSettings(question)
  return checkChoiceAnswerKey(question)
}

function checkChoiceAnswerKey(question: SingleAnswerChoice | MultipleAnswerChoice): string[] {
  const problems: string[] = []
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

/** Each target needs exactly one pair, and each option can be in one pair at most. */
function checkPairs(question: Matching): string[] {
  const problems: string[] = []
  const optionIds = new Set(question.options.map((option) => option.id))
  const targetIds = new Set(question.targets.map((target) => target.id))
  const pairsPerTarget = new Map<string, number>()
  const pairsPerOption = new Map<string, number>()

  for (const pair of question.answer) {
    if (!targetIds.has(pair.target)) problems.push(`answer key refers to target ${pair.target}, which does not exist`)
    if (!optionIds.has(pair.option)) problems.push(`answer key refers to option ${pair.option}, which does not exist`)
    pairsPerTarget.set(pair.target, (pairsPerTarget.get(pair.target) ?? 0) + 1)
    pairsPerOption.set(pair.option, (pairsPerOption.get(pair.option) ?? 0) + 1)
  }

  for (const target of question.targets) {
    const pairs = pairsPerTarget.get(target.id) ?? 0
    if (pairs === 0) problems.push(`target ${target.id} has no pair in the answer key`)
    if (pairs > 1) problems.push(`target ${target.id} is in more than one pair in the answer key`)
  }
  for (const [option, pairs] of pairsPerOption) {
    if (pairs > 1 && optionIds.has(option)) problems.push(`option ${option} is in more than one pair in the answer key`)
  }

  return problems
}

/** The answer key needs every item exactly once, in an order the learner does not start with. */
function checkOrder(question: Ordering): string[] {
  const problems: string[] = []
  const itemIds = question.items.map((item) => item.id)

  for (const id of new Set(question.answer)) {
    if (!itemIds.includes(id)) problems.push(`answer key refers to item ${id}, which does not exist`)
    else if (question.answer.indexOf(id) !== question.answer.lastIndexOf(id)) {
      problems.push(`item ${id} is in the answer key more than once`)
    }
  }
  for (const id of itemIds) {
    if (!question.answer.includes(id)) problems.push(`item ${id} is not in the answer key`)
  }

  // Shown in the correct order, the Question would answer itself.
  if (problems.length === 0 && itemIds.every((id, position) => question.answer[position] === id)) {
    problems.push('lists its items already in the correct order')
  }

  return problems
}

/** Checks the fields a simulated terminal needs. */
function checkTerminalShape(question: Record<string, unknown>): string[] {
  const problems: string[] = []

  if (!isText(question.shell) || !Object.hasOwn(terminalShells, question.shell)) {
    const known = Object.keys(terminalShells).map((shell) => `"${shell}"`)
    problems.push(`needs a shell, either ${known.join(' or ')}`)
  }
  if (!isText(question.shellPrompt)) problems.push('needs a shell prompt, such as "C:\\\\>"')

  const { commands, answer } = question
  if (!Array.isArray(commands) || commands.length === 0 || !commands.every(isCommand)) {
    problems.push('needs a list of commands, each with an ID, one or more ways to type it, and its output')
  } else {
    problems.push(...checkUniqueIds(commands, 'command'))
  }
  if (!Array.isArray(answer) || answer.length === 0 || !answer.every(isGoal)) {
    problems.push('needs an answer key listing goals, each with an ID, text and one or more commands')
  } else {
    problems.push(...checkUniqueIds(answer, 'goal'))
  }

  return problems
}

/** Each typed line must run one command, and each command must count towards one goal at most. */
function checkTerminalScript(question: SimulatedTerminal): string[] {
  const problems: string[] = []
  const { normalise } = terminalShells[question.shell]

  const commandTypedAs = new Map<string, string>()
  for (const command of question.commands) {
    for (const accepted of command.accepts) {
      const typed = normalise(accepted)
      const other = commandTypedAs.get(typed)
      if (other !== undefined && other !== command.id) {
        problems.push(`commands ${other} and ${command.id} can both be typed as "${accepted}"`)
      }
      commandTypedAs.set(typed, command.id)
    }
  }

  const commandIds = new Set(question.commands.map((command) => command.id))
  const commandsInGoals = new Set<string>()
  for (const goal of question.answer) {
    for (const id of new Set(goal.commands)) {
      if (!commandIds.has(id)) problems.push(`goal ${goal.id} refers to command ${id}, which does not exist`)
      else if (commandsInGoals.has(id)) problems.push(`command ${id} is in more than one goal`)
      commandsInGoals.add(id)
    }
  }

  return problems
}

/** The image must be there, and be the size that the regions are measured against. */
function checkImageFile({ image }: Hotspot, imageText: ImageText): string[] {
  const text = imageText(image.src)
  if (text === undefined) return [`refers to image ${image.src}, which does not exist`]
  if (!image.src.endsWith('.svg')) return [`refers to image ${image.src}, which is not an SVG file`]
  const svgTag = /<svg\b[^>]*>/.exec(text)?.[0] ?? ''
  const viewBox = /\sviewBox=["']([^"']*)["']/.exec(svgTag)?.[1]
  const expected = `0 0 ${image.width} ${image.height}`
  if (viewBox?.trim() !== expected) {
    return [`says image ${image.src} is ${image.width} by ${image.height}, but its viewBox is not "${expected}"`]
  }
  // These could give the image another shape, which moves the drawing away from the regions.
  if (/\s(width|height|preserveAspectRatio)=/.test(svgTag)) {
    return [`refers to image ${image.src}, whose <svg> tag must have no width, height or preserveAspectRatio`]
  }
  return []
}

/** Regions must be inside the image. If two overlapped, one mark would find both. */
function checkRegions({ image, regions }: Hotspot): string[] {
  const problems: string[] = []
  for (const { id, x, y, width, height } of regions) {
    if (x < 0 || y < 0 || x + width > image.width || y + height > image.height) {
      problems.push(`region ${id} is not inside the image`)
    }
  }
  regions.forEach((region, index) => {
    for (const other of regions.slice(index + 1)) {
      if (overlap(region, other)) problems.push(`regions ${region.id} and ${other.id} overlap`)
    }
  })
  return problems
}

function overlap(a: HotspotRegion, b: HotspotRegion) {
  return a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height
}

/** Checks a config form's fields: each needs an ID, a label and a type, and a dropdown needs options. */
function checkFieldsShape(fields: unknown): string[] {
  if (!Array.isArray(fields) || fields.length === 0 || !fields.every(isField)) {
    return ['needs a list of fields, each with an ID, a label and a type of text, dropdown or toggle']
  }
  const problems = checkUniqueIds(fields, 'field')
  for (const field of fields) {
    if (field.type === 'dropdown') {
      problems.push(...checkEntries(field.options, 'option').map((rule) => `field ${field.id}: ${rule}`))
    }
  }
  return problems
}

/** Every value must suit its field, and the answer key needs each scored field once, with something to change. */
function checkSettings(question: SimulatedConfigForm): string[] {
  const problems: string[] = []
  const fields = new Map(question.fields.map((field) => [field.id, field]))

  for (const field of question.fields) {
    if (field.initial === undefined) continue
    const mismatch = valueMismatch(field, field.initial)
    if (mismatch) problems.push(`field ${field.id}: starts with ${JSON.stringify(field.initial)}, which ${mismatch}`)
  }

  const scored = new Set<string>()
  const repeated = new Set<string>()
  for (const { field: id, value } of question.answer) {
    if (scored.has(id)) repeated.add(id)
    scored.add(id)
    const field = fields.get(id)
    if (!field) {
      problems.push(`answer key refers to field ${id}, which does not exist`)
      continue
    }
    const mismatch = valueMismatch(field, value)
    if (mismatch) problems.push(`answer key gives field ${id} the value ${JSON.stringify(value)}, which ${mismatch}`)
  }
  for (const id of repeated) problems.push(`field ${id} is in the answer key more than once`)

  // Submitted as it is first shown, the form would earn every Point.
  if (problems.length === 0 && question.answer.every((setting) => isCorrect(setting, initialValue(fields.get(setting.field)!)))) {
    problems.push('starts with every scored field already correct')
  }

  return problems
}

/** Why a field cannot hold a value, or undefined if it can. */
function valueMismatch(field: ConfigField, value: unknown): string | undefined {
  if (field.type === 'toggle') return typeof value === 'boolean' ? undefined : 'is not true or false'
  if (field.type === 'text') return typeof value === 'string' ? undefined : 'is not text'
  return field.options.some((option) => option.id === value) ? undefined : 'is not one of its options'
}

/** Checks a list of options, targets or items: each needs an ID and text, and IDs must not repeat. */
function checkEntries(entries: unknown, kind: 'option' | 'target' | 'item'): string[] {
  const fewest = kind === 'target' ? 1 : 2
  if (!Array.isArray(entries) || entries.length < fewest || !entries.every(isEntry)) {
    return [`needs a list of ${kind}s, each with an ID and text`]
  }
  return checkUniqueIds(entries, kind)
}

function checkUniqueIds(entries: { id: string }[], kind: string): string[] {
  const problems: string[] = []
  const ids = new Set<string>()
  for (const entry of entries) {
    if (ids.has(entry.id)) problems.push(`has more than one ${kind} with ID ${entry.id}`)
    ids.add(entry.id)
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

function isEntry(value: unknown): value is { id: string; text: string } {
  return isRecord(value) && isText(value.id) && isText(value.text)
}

function isPair(value: unknown): value is MatchingPair {
  return isRecord(value) && isText(value.target) && isText(value.option)
}

function isImage(value: unknown): value is Hotspot['image'] {
  return isRecord(value) && isText(value.src) && isText(value.alt) && isSize(value.width) && isSize(value.height)
}

function isRegion(value: unknown): value is HotspotRegion {
  return (
    isRecord(value) &&
    Number.isInteger(value.x) &&
    Number.isInteger(value.y) &&
    isSize(value.width) &&
    isSize(value.height) &&
    isEntry(value)
  )
}

/** A whole number above zero. */
function isSize(value: unknown): value is number {
  return Number.isInteger(value) && (value as number) > 0
}

/** The output may be empty, because some commands print nothing. */
function isCommand(value: unknown): value is TerminalCommand {
  return isRecord(value) && isText(value.id) && isTextList(value.accepts) && typeof value.output === 'string'
}

function isGoal(value: unknown): value is TerminalGoal {
  return isRecord(value) && isText(value.id) && isText(value.text) && isTextList(value.commands)
}

function isTextList(value: unknown): value is string[] {
  return Array.isArray(value) && value.length > 0 && value.every(isText)
}

function isField(value: unknown): value is ConfigField {
  return (
    isRecord(value) &&
    isText(value.id) &&
    isText(value.label) &&
    (value.type === 'text' || value.type === 'dropdown' || value.type === 'toggle')
  )
}

function isSetting(value: unknown): value is ConfigSetting {
  return isRecord(value) && isText(value.field) && (isText(value.value) || typeof value.value === 'boolean')
}
