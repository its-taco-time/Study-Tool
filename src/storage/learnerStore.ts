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
  /** What the learner gave, in the form the Question's Interaction Type captures it: for a Performance-Based Question, by Task id. */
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
  /** The chosen Domains and Objectives, by official number. Neither chosen means the whole Exam, and `review` means a mistake review. */
  scope: { domains: string[]; objectives: string[]; review?: boolean }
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
  /** The Mock Exam drew from the harder Questions only. */
  harderOnly?: boolean
  /** When the Mock Exam ended, as an ISO 8601 time in UTC. */
  finishedAt: string
  /** The device the Mock Exam was taken on. */
  deviceId: string
}

/** What the app supplies to record a Mock Exam; the store adds the ID, time and device. */
export type NewMockExamRecord = Pick<MockExamRecord, 'sessionId' | 'examCode' | 'questions' | 'timedOut' | 'harderOnly'>

/**
 * Where the learner is in a Mock Exam that has not finished, saved as they go so that
 * it survives the app being closed. Its answers become Attempts only when it is
 * submitted, so until then this is their only copy.
 */
export interface UnfinishedMockExam {
  /** The Mock Exam's ID, shared by its Attempts. */
  sessionId: string
  certificationId: string
  examCode: string
  /** The Mock Exam's Questions, in the order they are asked. */
  questionIds: string[]
  /** `complete` is false for a part-way answer, and missing in a copy saved before those were kept. */
  answers: (Pick<Attempt, 'questionId' | 'answer' | 'answeredAt'> & { complete?: boolean })[]
  /** The IDs of the Questions Marked for Review. Missing in a copy saved before there were marks. */
  marked?: string[]
  /** The index in `questionIds` of the Question the learner is on. */
  position: number
  /** How long the Mock Exam has been open in the foreground, in milliseconds. */
  timeUsed: number
  /** The Mock Exam drew from the harder Questions only. */
  harderOnly?: boolean
}

export interface LearnerStore {
  /**
   * Calls the listener once a newer version of the app, in another tab, has taken over the saved data.
   * From then on, nothing can be read or saved here. Returns a function that stops listening.
   */
  onReplaced(listener: () => void): () => void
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
  /** Saves where the learner is in a Mock Exam, replacing any unfinished one. */
  saveMockExam(mockExam: UnfinishedMockExam): Promise<void>
  /** The Mock Exam the learner has not submitted or discarded, if any. */
  unfinishedMockExam(): Promise<UnfinishedMockExam | undefined>
  /**
   * Records a finished Mock Exam and its Attempts, and removes its unfinished copy. All
   * of it happens or none does, so answers are never lost or recorded twice.
   */
  submitMockExam(mockExam: NewMockExamRecord, attempts: NewAttempt[]): Promise<void>
  /** Every finished Mock Exam, oldest first. */
  mockExams(): Promise<MockExamRecord[]>
  /** Throws a Mock Exam away, with its answers. */
  discardMockExam(sessionId: string): Promise<void>
}

const DATABASE_VERSION = 5
const ATTEMPTS = 'attempts'
const REPORTS = 'reports'
/** At most one record: the unfinished Practice session. */
const PRACTICE = 'practice'
/** At most one record: the unfinished Mock Exam. */
const MOCK_EXAM = 'mockExam'
const UNFINISHED = 'unfinished'
/** The finished Mock Exams. */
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
  const ready = openDatabase(name, () => {
    isReplaced = true
    replacedListeners.forEach((listener) => listener())
  }).then(async (db) => ({ db, deviceId: await deviceIdOf(db) }))
  const answeredAtFor = orderedTimes()
  const reportedAtFor = orderedTimes()
  let askedForPersistence = false
  let isReplaced = false
  const replacedListeners = new Set<() => void>()

  function attemptFrom(newAttempt: NewAttempt, deviceId: string): Attempt {
    return { ...newAttempt, id: newId(), answeredAt: answeredAtFor(newAttempt.answeredAt), deviceId }
  }

  /** Asked once there is learner data worth keeping, straight after the learner acted. */
  function askForPersistenceOnce() {
    if (askedForPersistence) return
    askedForPersistence = true
    void askForPersistentStorage()
  }

  return {
    onReplaced(listener) {
      replacedListeners.add(listener)
      if (isReplaced) listener()
      return () => {
        replacedListeners.delete(listener)
      }
    },

    async recordAttempt(newAttempt) {
      const { db, deviceId } = await ready
      const attempt = attemptFrom(newAttempt, deviceId)
      await add(db, ATTEMPTS, attempt)
      askForPersistenceOnce()
      return attempt
    },

    async attempts() {
      return oldestFirst<Attempt>((await ready).db, ATTEMPTS, (attempt) => attempt.answeredAt)
    },

    async recordReport(newReport) {
      const { db, deviceId } = await ready
      const report: Report = { ...newReport, id: newId(), reportedAt: reportedAtFor(), deviceId }
      await add(db, REPORTS, report)
      return report
    },

    async reports() {
      return oldestFirst<Report>((await ready).db, REPORTS, (report) => report.reportedAt)
    },

    async savePractice(practice) {
      await saveUnfinished((await ready).db, PRACTICE, practice)
    },

    async unfinishedPractice() {
      return unfinished<UnfinishedPractice>((await ready).db, PRACTICE)
    },

    async endPractice(sessionId) {
      await endUnfinished((await ready).db, PRACTICE, sessionId)
    },

    async saveMockExam(mockExam) {
      await saveUnfinished((await ready).db, MOCK_EXAM, mockExam)
    },

    async unfinishedMockExam() {
      return unfinished<UnfinishedMockExam>((await ready).db, MOCK_EXAM)
    },

    async submitMockExam(newMockExam, newAttempts) {
      const { db, deviceId } = await ready
      const transaction = db.transaction([ATTEMPTS, MOCK_EXAMS, MOCK_EXAM], 'readwrite')
      const attempts = transaction.objectStore(ATTEMPTS)
      for (const newAttempt of newAttempts) attempts.add(attemptFrom(newAttempt, deviceId))
      const mockExam: MockExamRecord = { ...newMockExam, id: newId(), finishedAt: new Date().toISOString(), deviceId }
      transaction.objectStore(MOCK_EXAMS).add(mockExam)
      await deleteUnfinished(transaction, MOCK_EXAM, newMockExam.sessionId)
      askForPersistenceOnce()
    },

    async discardMockExam(sessionId) {
      await endUnfinished((await ready).db, MOCK_EXAM, sessionId)
    },

    async mockExams() {
      return oldestFirst<MockExamRecord>((await ready).db, MOCK_EXAMS, (mockExam) => mockExam.finishedAt)
    },
  }
}

/**
 * Times for one kind of record, so that records made on this device keep their order even
 * within one millisecond. A time that is given is kept, even if later records are already made.
 */
function orderedTimes() {
  let latest = 0
  return (given?: string) => {
    const time = given ? Date.parse(given) : Math.max(Date.now(), latest + 1)
    latest = Math.max(time, latest)
    return new Date(time).toISOString()
  }
}

/** The stores that only ever have records added. */
type HistoryStore = typeof ATTEMPTS | typeof REPORTS | typeof MOCK_EXAMS

async function add(db: IDBDatabase, store: HistoryStore, record: object) {
  const transaction = db.transaction(store, 'readwrite')
  transaction.objectStore(store).add(record)
  await completion(transaction)
}

/** Every record in the store, in the order of its time. */
async function oldestFirst<T>(db: IDBDatabase, store: HistoryStore, timeOf: (record: T) => string): Promise<T[]> {
  const all = await request<T[]>(db.transaction(store).objectStore(store).getAll())
  return all.sort((a, b) => timeOf(a).localeCompare(timeOf(b)))
}

/** The stores that hold at most one record: a session the learner has not finished. */
type UnfinishedStore = typeof PRACTICE | typeof MOCK_EXAM

async function saveUnfinished(db: IDBDatabase, store: UnfinishedStore, session: { sessionId: string }) {
  const transaction = db.transaction(store, 'readwrite')
  transaction.objectStore(store).put(session, UNFINISHED)
  await completion(transaction)
}

function unfinished<T>(db: IDBDatabase, store: UnfinishedStore) {
  return request<T | undefined>(db.transaction(store).objectStore(store).get(UNFINISHED))
}

async function endUnfinished(db: IDBDatabase, store: UnfinishedStore, sessionId: string) {
  await deleteUnfinished(db.transaction(store, 'readwrite'), store, sessionId)
}

/** Deletes the session as the last step of `transaction`, and waits for it to complete. */
async function deleteUnfinished(transaction: IDBTransaction, store: UnfinishedStore, sessionId: string) {
  const sessions = transaction.objectStore(store)
  // A later session may already have replaced this one; that one stays.
  const saved = await request<{ sessionId: string } | undefined>(sessions.get(UNFINISHED))
  if (saved?.sessionId === sessionId) sessions.delete(UNFINISHED)
  await completion(transaction)
}

/** Asks the browser not to clear the learner's data when space runs low. */
async function askForPersistentStorage(): Promise<void> {
  try {
    if (navigator.storage?.persist && !(await navigator.storage.persisted())) await navigator.storage.persist()
  } catch {
    // The data stays in best-effort storage, which still works.
  }
}

async function openDatabase(name: string, onReplaced: () => void): Promise<IDBDatabase> {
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
    if (event.oldVersion < 4) db.createObjectStore(MOCK_EXAM)
    if (event.oldVersion < 5) db.createObjectStore(MOCK_EXAMS, { keyPath: 'id' })
  }
  const db = await request<IDBDatabase>(opening)
  // A newer version of the app, open in another tab, cannot upgrade the database while this one holds it.
  db.onversionchange = () => {
    db.close()
    onReplaced()
  }
  return db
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
