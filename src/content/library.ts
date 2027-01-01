/**
 * The content model: Certification → Exam → Domain → Objective.
 * Nothing here is specific to any one awarding body. A new Certification
 * is added by adding content files alone.
 *
 * The app starts with each Exam's outline. An Exam's Questions are loaded the
 * first time the learner needs them.
 *
 * Content layout (relative to a content root):
 *   <certification-folder>/certification.json
 *   <certification-folder>/<exam-code>/exam.json
 *   <certification-folder>/<exam-code>/questions/<objective-number>.json
 *   <certification-folder>/<exam-code>/images/<name>.svg
 */

import type { Interaction, Question } from './questions'

export interface Objective {
  /** Official number, such as "2.1". */
  number: string
  /** Official wording. */
  text: string
  /** The Objective's Questions in the Question Bank, in file order. */
  questions: Question[]
}

export interface Domain {
  /** Official number, such as "2.0". */
  number: string
  name: string
  /** Official weighting, as a whole percentage of the Exam. */
  weighting: number
  objectives: Objective[]
}

/** An Exam without its Questions, as its exam.json holds it. */
export interface ExamOutline {
  /** The exam code, which identifies this Exam version. */
  code: string
  name: string
  /** The most Questions the real Exam has. */
  questionLimit: number
  timeLimitMinutes: number
  passMark: number
  /** The scale used for estimated scores. */
  scale: { min: number; max: number }
  domains: DomainOutline[]
}

export type DomainOutline = Omit<Domain, 'objectives'> & { objectives: ObjectiveOutline[] }

export type ObjectiveOutline = Omit<Objective, 'questions'>

/** An Exam with its Questions. */
export interface Exam extends ExamOutline {
  domains: Domain[]
}

export interface Certification {
  id: string
  name: string
  exams: ExamOutline[]
}

export interface Library {
  certifications: Certification[]
  /** The Exam with its Questions, or undefined if they have not been loaded yet. */
  loadedExam(outline: ExamOutline): Exam | undefined
  /** Loads the Exam's Questions, once. A load that failed is tried again the next time. */
  loadExam(outline: ExamOutline): Promise<Exam>
}

/** A Library that has every Exam's Questions from the start. */
export interface LoadedLibrary extends Library {
  certifications: (Certification & { exams: Exam[] })[]
}

/** Finds an Exam by its Certification's ID and its code. Each is undefined if the Library does not hold it. */
export function findExam(
  library: Library,
  certificationId: string | undefined,
  examCode: string | undefined,
): { certification?: Certification; exam?: ExamOutline } {
  const certification = library.certifications.find((c) => c.id === certificationId)
  return { certification, exam: certification?.exams.find((e) => e.code === examCode) }
}

/** Finds a Question by its ID, with the Exam and Objective it belongs to. Undefined if none of the Exams holds it. */
export function findQuestion(
  exams: Exam[],
  questionId: string,
): { question: Question; exam: Exam; objective: Objective } | undefined {
  for (const exam of exams)
    for (const domain of exam.domains)
      for (const objective of domain.objectives) {
        const question = objective.questions.find((q) => q.id === questionId)
        if (question) return { question, exam, objective }
      }
  return undefined
}

/** The Exam's Objectives, in Exam order. */
export function objectivesOf(exam: Exam): Objective[] {
  return exam.domains.flatMap((domain) => domain.objectives)
}

/** Every Question of an Exam or a Domain, in Question Bank order. */
export function questionsIn(part: Exam | Domain): Question[] {
  const objectives = 'domains' in part ? objectivesOf(part) : part.objectives
  return objectives.flatMap((objective) => objective.questions)
}

interface QuestionFile {
  questions: Question[]
}

interface CertificationFile {
  id: string
  name: string
  /** Exam codes, in the order the learner sees them. */
  exams: string[]
}

/**
 * Builds a Library that has every Question from the start, from content files keyed by path as
 * `import.meta.glob` gives them, and from the addresses of image files, keyed by path in the same way.
 * It trusts the files' shape: checking content files is a separate build step.
 */
export function loadLibrary(
  files: Record<string, unknown>,
  imageAddresses: Record<string, string> = {},
): LoadedLibrary {
  return loadedLibrary(
    readCertifications(files, (outline, examFolder) => withQuestions(outline, examFolder, files, imageAddresses)),
  )
}

/** A Library from Certifications whose Exams already have their Questions. */
export function loadedLibrary(certifications: LoadedLibrary['certifications']): LoadedLibrary {
  return {
    certifications,
    loadedExam: (outline) => outline as Exam,
    loadExam: (outline) => Promise.resolve(outline as Exam),
  }
}

/**
 * Builds a Library that loads an Exam's Questions when asked. `outlineFiles` holds the
 * certification.json and exam.json files, and `questionFiles` a way to load each Question file.
 */
export function loadLibraryInParts(
  outlineFiles: Record<string, unknown>,
  questionFiles: Record<string, () => Promise<unknown>>,
  imageAddresses: Record<string, string> = {},
): Library {
  const folders = new Map<ExamOutline, string>()
  const certifications = readCertifications(outlineFiles, (outline, examFolder) => {
    folders.set(outline, examFolder)
    return outline
  })
  const loaded = new Map<ExamOutline, Exam>()
  const loading = new Map<ExamOutline, Promise<Exam>>()

  async function load(outline: ExamOutline): Promise<Exam> {
    const examFolder = folders.get(outline)!
    const files = Object.fromEntries(
      await Promise.all(
        Object.entries(questionFiles)
          .filter(([path]) => path.startsWith(`${examFolder}questions/`))
          .map(async ([path, loadFile]) => [path, await loadFile()] as const),
      ),
    )
    const exam = withQuestions(outline, examFolder, files, imageAddresses)
    loaded.set(outline, exam)
    return exam
  }

  return {
    certifications,
    loadedExam: (outline) => loaded.get(outline),
    loadExam(outline) {
      let promise = loading.get(outline)
      if (!promise) {
        promise = load(outline)
        loading.set(outline, promise)
        promise.catch(() => loading.delete(outline))
      }
      return promise
    },
  }
}

/** The Certifications, by name, with what `examFrom` makes of each Exam they list. */
function readCertifications<E extends ExamOutline>(
  files: Record<string, unknown>,
  examFrom: (outline: ExamOutline, examFolder: string) => E,
) {
  const certifications = Object.entries(files)
    .filter(([path]) => path.endsWith('/certification.json'))
    .map(([path, file]) => {
      const folder = path.slice(0, -'certification.json'.length)
      const certification = file as CertificationFile
      const exams = certification.exams.map((code) => {
        const outline = files[`${folder}${code}/exam.json`] as ExamOutline | undefined
        if (!outline) throw new Error(`Exam ${code} is listed in ${path} but ${folder}${code}/exam.json is missing`)
        return examFrom(outline, `${folder}${code}/`)
      })
      return { id: certification.id, name: certification.name, exams }
    })
  return certifications.sort((a, b) => a.name.localeCompare(b.name))
}

/** The Exam with the Questions of its Question files. */
function withQuestions(
  outline: ExamOutline,
  examFolder: string,
  files: Record<string, unknown>,
  imageAddresses: Record<string, string>,
): Exam {
  return {
    ...outline,
    domains: outline.domains.map((domain) => ({
      ...domain,
      objectives: domain.objectives.map((objective) => {
        const file = files[`${examFolder}questions/${objective.number}.json`] as QuestionFile | undefined
        return {
          ...objective,
          questions: file?.questions.map((question) => withImageAddresses(question, examFolder, imageAddresses)) ?? [],
        }
      }),
    })),
  }
}

/** Points every image in the Question, or in its Tasks, at the address the app loads it from. */
function withImageAddresses(question: Question, examFolder: string, imageAddresses: Record<string, string>): Question {
  function resolve<T extends Interaction>(interaction: T): T {
    if (interaction.type !== 'hotspot') return interaction
    const path = `${examFolder}${interaction.image.src}`
    const src = imageAddresses[path]
    if (src === undefined) throw new Error(`${interaction.id} uses image ${path}, which is missing`)
    return { ...interaction, image: { ...interaction.image, src } }
  }
  return question.type === 'performance-based' ? { ...question, tasks: question.tasks.map(resolve) } : resolve(question)
}
