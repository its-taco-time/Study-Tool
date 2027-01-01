import { createContext, use } from 'react'
import { useParams } from 'react-router'
import { type Certification, type Domain, type Exam, findExam, type Library } from './library'

export const LibraryContext = createContext<Library | null>(null)

export function useLibrary(): Library {
  const library = use(LibraryContext)
  if (!library) throw new Error('useLibrary must be used inside <App>')
  return library
}

/** Finds the Certification, Exam and Domain named in the current route, where present. */
export function useRouteContent(): {
  certification?: Certification
  exam?: Exam
  domain?: Domain
} {
  const { certificationId, examCode, domainNumber } = useParams()
  const library = useLibrary()
  const { certification, exam } = findExam(library, certificationId, examCode)
  const domain = exam?.domains.find((d) => d.number === domainNumber)
  return { certification, exam, domain }
}
