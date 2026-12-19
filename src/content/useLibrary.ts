import { createContext, use } from 'react'
import { useParams } from 'react-router'
import type { Certification, Domain, Exam, Library, Objective } from './library'

export const LibraryContext = createContext<Library | null>(null)

export function useLibrary(): Library {
  const library = use(LibraryContext)
  if (!library) throw new Error('useLibrary must be used inside <App>')
  return library
}

/** Finds the Certification, Exam, Domain and Objective named in the current route, where present. */
export function useRouteContent(): {
  certification?: Certification
  exam?: Exam
  domain?: Domain
  objective?: Objective
} {
  const { certificationId, examCode, domainNumber, objectiveNumber } = useParams()
  const library = useLibrary()
  const certification = library.certifications.find((c) => c.id === certificationId)
  const exam = certification?.exams.find((e) => e.code === examCode)
  const domain = exam?.domains.find((d) => d.number === domainNumber)
  const objective = domain?.objectives.find((o) => o.number === objectiveNumber)
  return { certification, exam, domain, objective }
}
