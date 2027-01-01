import { createContext, use } from 'react'
import { useParams } from 'react-router'
import { type Certification, type Domain, type Exam, type ExamOutline, findExam, type Library } from './library'

export const LibraryContext = createContext<Library | null>(null)

export function useLibrary(): Library {
  const library = use(LibraryContext)
  if (!library) throw new Error('useLibrary must be used inside <App>')
  return library
}

/** The Certification and Exam named in the current route, where present, without Questions. */
export function useRouteOutline(): { certification?: Certification; outline?: ExamOutline } {
  const { certificationId, examCode } = useParams()
  const { certification, exam } = findExam(useLibrary(), certificationId, examCode)
  return { certification, outline: exam }
}

/**
 * Finds the Certification, Exam and Domain named in the current route, where present.
 * The Exam is there only once its Questions are loaded, which `<WithQuestions>` waits for.
 */
export function useRouteContent(): {
  certification?: Certification
  exam?: Exam
  domain?: Domain
} {
  const { domainNumber } = useParams()
  const library = useLibrary()
  const { certification, outline } = useRouteOutline()
  const exam = outline && library.loadedExam(outline)
  const domain = exam?.domains.find((d) => d.number === domainNumber)
  return { certification, exam, domain }
}
