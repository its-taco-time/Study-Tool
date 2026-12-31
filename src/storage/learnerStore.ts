/**
 * The storage module: all learner data on the device goes through here (ADR-0001).
 * It is held in IndexedDB. Attempts are only ever added, never changed, and
 * every record has a globally unique ID, so two devices' histories can later
 * be merged by combining the two lists.
 */

/** One record of the learner answering one Question. Never changed once recorded. */
export interface Attempt {
  /** Globally unique. */
  id: string
  questionId: string
  /** What the learner gave, in the form the Question's Interaction Type captures it. */
  answer: unknown
  pointsEarned: number
  pointsAvailable: number
  /** When the Question was answered, as an ISO 8601 time in UTC. */
  answeredAt: string
  /** The Practice session or Mock Exam the Attempt belongs to. */
  sessionId: string
  /** The device the Attempt was recorded on. */
  deviceId: string
}

/**
 * What the app supplies to record an Attempt; the store adds the ID and device. The time
 * is now, unless the Question was answered earlier than the Attempt is recorded.
 */
export type NewAttempt = Pick<Attempt, 'questionId' | 'answer' | 'pointsEarned' | 'pointsAvailable' | 'sessionId'> &
  Partial<Pick<Attempt, 'answeredAt'>>

/** A note the learner attaches to a Question that seems wrong or unclear, so it can be fixed in the Question Bank. */
export interface Report {
  /** Globally unique. */
  id: string
  questionId: string
  note: string
  /** When the Report was made, as an ISO 8601 time in UTC. */
  reportedAt: string
  /** The device the Report was made on. */
  deviceId: string
}

/** What the app supplies to make a Report; the store adds the ID, time and device. */
export type NewReport = Pick<Report, 'questionId' | 'note'>

/**
 * Where the learner is in a Practice session that has not finished, saved after
 * every answer so that it survives the app being closed. Unlike Attempts, it is
 * replaced as the session goes on and removed when the session ends.
 */
export interface UnfinishedPractice {
  /** The session's ID, shared by its Attempts. */
  sessionId: string
  certificationId: string
  examCode: string
  /** The chosen Domains and Objectives, by official number. Neither chosen means the whole Exam. */
  scope: { domains: string[]; objectives: string[] }
  /** The session's Questions, in the order they are served. */
  questionIds: string[]
  /** The index in `questionIds` of the Question the learner is on. */
  position: number
  /** The learner's answer to that Question, once submitted. */
  answer?: { value: unknown }
}

/** One Question of a finished Mock Exam, as it was scored then. */
export interface ScoredQuestion {
  questionId: string
  /** The official number of the Domain the Question came from. */
  domainNumber: string
  /** The learner's answer. Missing if the Question was left unanswered. */
  answer?: { value: unknown }
  pointsEarned: number
  pointsAvailable: number
}

/** A finished Mock Exam, kept as history. Never changed once recorded. */
export interface MockExamRecord {
  /** Globally unique. */
  id: string
  /** The Mock Exam's session ID, shared by its Attempts. */
  sessionId: string
  examCode: string
  /** Every Question, in the order asked. The score is worked out from these. */
  questions: ScoredQuestion[]
  /** The Mock Exam was submitted because time ran out. */
  timedOut: boolean
  /** When the Mock Exam ended, as an ISO 8601 time in UTC. */
  finishedAt: string
  /** The device the Mock Exam was taken on. */
  deviceId: string
}

/** What the app supplies to record a Mock Exam; the store adds the ID, time and device. */
export type NewMockExamRecord = Pick<MockExamRecord, 'sessionId' | 'examCode' | 'questions' | 'timedOut'>

export interface LearnerStore {
  recordAttempt(attempt: NewAttempt): Promise<Attempt>
  /** Every Attempt recorded, oldest first. */
  attempts(): Promise<Attempt[]>
  recordReport(report: NewReport): Promise<Report>
  /** Every Report made, oldest first. */
  reports(): Promise<Report[]>
  /** Saves where the learner is in a Practice session, replacing any unfinished session. */
  savePractice(practice: UnfinishedPractice): Promise<void>
  /** The Practice session the learner has not finished or discarded, if any. */
  unfinishedPractice(): Promise<UnfinishedPractice | undefined>
  /** Ends a Practice session, so it is no longer offered for resume. Its Attempts are kept. */
  endPractice(sessionId: string): Promise<void>
  recordMockExam(mockExam: NewMockExamRecord): Promise<MockExamRecord>
  /** Every finished Mock Exam, oldest first. */
  mockExams(): Promise<MockExamRecord[]>
}

const DATABASE_VERSION = 5
const ATTEMPTS = 'attempts'
const REPORTS = 'reports'
/** At most one record: the unfinished Practice session. */
const PRACTICE = 'practice'
const UNFINISHED = 'unfinished'
const MOCK_EXAMS = 'mockExams'
/** Facts about this device, keyed by name. */
const DEVICE = 'device'
const DEVICE_ID = 'deviceId'

/** A new globally unique ID, for any record. */
export function newId(): string {
  return crypto.randomUUID()
}

/**
 * Opens the learner's data on this device. The database opens on first use,
 * so the app can start before it is ready.
 */
export function openLearnerStore(name = 'study-tool'): LearnerStore {
  // Every operation awaits this same promise, so their transactions start in
  // the order the operations were called, and IndexedDB keeps that order:
  // reading Attempts straight after recording one sees it.
  const ready = openDatabase(name).then(async (db) => ({ db, deviceId: await deviceIdOf(db) }))
  /** Attempts recorded on this device keep their order even within one millisecond. */
  let lastAnsweredAt = 0
  /** Reports made on this device keep their order even within one millisecond. */
  let lastReportedAt = 0
  let askedForPersistence = false

  return {
    async recordAttempt(newAttempt) {
      const { db, deviceId } = await ready
      lastAnsweredAt = Math.max(newAttempt.answeredAt ? Date.parse(newAttempt.answeredAt) : Date.now(), lastAnsweredAt + 1)
      const attempt: Attempt = {
        ...newAttempt,
        id: newId(),
        answeredAt: new Date(lastAnsweredAt).toISOString(),
        deviceId,
      }
      const transaction = db.transaction(ATTEMPTS, 'readwrite')
      transaction.objectStore(ATTEMPTS).add(attempt)
      await completion(transaction)

      // Asked once there is learner data worth keeping, straight after the learner acted.
      if (!askedForPersistence) {
        askedForPersistence = true
        void askForPersistentStorage()
      }
      return attempt
    },

    async attempts() {
      const { db } = await ready
      const all = await request<Attempt[]>(db.transaction(ATTEMPTS).objectStore(ATTEMPTS).getAll())
      return all.sort((a, b) => a.answeredAt.localeCompare(b.answeredAt))
    },

    async recordReport(newReport) {
      const { db, deviceId } = await ready
      lastReportedAt = Math.max(Date.now(), lastReportedAt + 1)
      const report: Report = { ...newReport, id: newId(), reportedAt: new Date(lastReportedAt).toISOString(), deviceId }
      const transaction = db.transaction(REPORTS, 'readwrite')
      transaction.objectStore(REPORTS).add(report)
      await completion(transaction)
      return report
    },

    async reports() {
      const { db } = await ready
      const all = await request<Report[]>(db.transaction(REPORTS).objectStore(REPORTS).getAll())
      return all.sort((a, b) => a.reportedAt.localeCompare(b.reportedAt))
    },

    async savePractice(practice) {
      const { db } = await ready
      const transaction = db.transaction(PRACTICE, 'readwrite')
      transaction.objectStore(PRACTICE).put(practice, UNFINISHED)
      await completion(transaction)
    },

    async unfinishedPractice() {
      const { db } = await ready
      return request<UnfinishedPractice | undefined>(db.transaction(PRACTICE).objectStore(PRACTICE).get(UNFINISHED))
    },

    async endPractice(sessionId) {
      const { db } = await ready
      const transaction = db.transaction(PRACTICE, 'readwrite')
      const practice = transaction.objectStore(PRACTICE)
      // A later session may already have replaced this one; that one stays.
      const unfinished = await request<UnfinishedPractice | undefined>(practice.get(UNFINISHED))
      if (unfinished?.sessionId === sessionId) practice.delete(UNFINISHED)
      await completion(transaction)
    },

    async recordMockExam(newMockExam) {
      const { db, deviceId } = await ready
      const mockExam: MockExamRecord = { ...newMockExam, id: newId(), finishedAt: new Date().toISOString(), deviceId }
      const transaction = db.transaction(MOCK_EXAMS, 'readwrite')
      transaction.objectStore(MOCK_EXAMS).add(mockExam)
      await completion(transaction)
      return mockExam
    },

    async mockExams() {
      const { db } = await ready
      const all = await request<MockExamRecord[]>(db.transaction(MOCK_EXAMS).objectStore(MOCK_EXAMS).getAll())
      return all.sort((a, b) => a.finishedAt.localeCompare(b.finishedAt))
    },
  }
}

/** Asks the browser not to clear the learner's data when space runs low. */
async function askForPersistentStorage(): Promise<void> {
  try {
    if (navigator.storage?.persist && !(await navigator.storage.persisted())) await navigator.storage.persist()
  } catch {
    // The data stays in best-effort storage, which still works.
  }
}

function openDatabase(name: string): Promise<IDBDatabase> {
  const opening = indexedDB.open(name, DATABASE_VERSION)
  opening.onupgradeneeded = (event) => {
    const db = opening.result
    // Each step adds what its version brought, so a database from any earlier version catches up.
    if (event.oldVersion < 1) {
      db.createObjectStore(ATTEMPTS, { keyPath: 'id' })
      db.createObjectStore(DEVICE)
    }
    if (event.oldVersion < 2) db.createObjectStore(REPORTS, { keyPath: 'id' })
    if (event.oldVersion < 3) db.createObjectStore(PRACTICE)
    if (event.oldVersion < 5) db.createObjectStore(MOCK_EXAMS, { keyPath: 'id' })
  }
  return request(opening)
}

/** This device's ID, made the first time the database is opened. */
async function deviceIdOf(db: IDBDatabase): Promise<string> {
  const transaction = db.transaction(DEVICE, 'readwrite')
  const device = transaction.objectStore(DEVICE)
  let deviceId = await request<string | undefined>(device.get(DEVICE_ID))
  if (deviceId === undefined) {
    deviceId = newId()
    device.add(deviceId, DEVICE_ID)
  }
  await completion(transaction)
  return deviceId
}

function request<T>(request: IDBRequest): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result as T)
    request.onerror = () => reject(request.error)
  })
}

function completion(transaction: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    transaction.oncomplete = () => resolve()
    transaction.onerror = () => reject(transaction.error)
    transaction.onabort = () => reject(transaction.error)
  })
}
