/**
 * The content model: Certification → Exam → Domain → Objective.
 * Nothing here is specific to any one awarding body. A new Certification
 * is added by adding content files alone.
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

export interface Exam {
  /** The exam code, which identifies this Exam version. */
  code: string
  name: string
  /** The most Questions the real Exam has. */
  questionLimit: number
  timeLimitMinutes: number
  passMark: number
  /** The scale used for estimated scores. */
  scale: { min: number; max: number }
  domains: Domain[]
}

export interface Certification {
  id: string
  name: string
  exams: Exam[]
}

export interface Library {
  certifications: Certification[]
}

/** Finds an Exam by its Certification's ID and its code. Each is undefined if the Library does not hold it. */
export function findExam(
  library: Library,
  certificationId: string | undefined,
  examCode: string | undefined,
): { certification?: Certification; exam?: Exam } {
  const certification = library.certifications.find((c) => c.id === certificationId)
  return { certification, exam: certification?.exams.find((e) => e.code === examCode) }
}

/** Finds a Question by its ID, with the Exam and Objective it belongs to. Undefined if it has left the Question Bank. */
export function findQuestion(
  library: Library,
  questionId: string,
): { question: Question; exam: Exam; objective: Objective } | undefined {
  for (const certification of library.certifications)
    for (const exam of certification.exams)
      for (const domain of exam.domains)
        for (const objective of domain.objectives) {
          const question = objective.questions.find((q) => q.id === questionId)
          if (question) return { question, exam, objective }
        }
  return undefined
}

/** An Exam as its exam.json holds it: Objectives come without their Questions. */
export type ExamFile = Omit<Exam, 'domains'> & {
  domains: (Omit<Domain, 'objectives'> & { objectives: Omit<Objective, 'questions'>[] })[]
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
 * Builds the Library from content files, keyed by path as `import.meta.glob`
 * gives them, and from the addresses of image files, keyed by path in the same way.
 * It trusts the files' shape: checking content files is a separate build step.
 */
export function loadLibrary(files: Record<string, unknown>, imageAddresses: Record<string, string> = {}): Library {
  const certifications: Certification[] = []

  for (const [path, file] of Object.entries(files)) {
    if (!path.endsWith('/certification.json')) continue
    const folder = path.slice(0, -'certification.json'.length)
    const certification = file as CertificationFile

    const exams = certification.exams.map((code) => {
      const exam = files[`${folder}${code}/exam.json`] as ExamFile | undefined
      if (!exam) throw new Error(`Exam ${code} is listed in ${path} but ${folder}${code}/exam.json is missing`)
      return withQuestions(exam, (objective) => {
        const questionFile = files[`${folder}${code}/questions/${objective}.json`] as QuestionFile | undefined
        return questionFile?.questions.map((question) =>
          withImageAddresses(question, `${folder}${code}/`, imageAddresses),
        )
      })
    })

    certifications.push({ id: certification.id, name: certification.name, exams })
  }

  certifications.sort((a, b) => a.name.localeCompare(b.name))
  return { certifications }
}

function withQuestions(exam: ExamFile, questionsFor: (objective: string) => Question[] | undefined): Exam {
  return {
    ...exam,
    domains: exam.domains.map((domain) => ({
      ...domain,
      objectives: domain.objectives.map((objective) => ({
        ...objective,
        questions: questionsFor(objective.number) ?? [],
      })),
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
