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

/** What the app supplies to record an Attempt; the store adds the ID, time and device. */
export type NewAttempt = Pick<Attempt, 'questionId' | 'answer' | 'pointsEarned' | 'pointsAvailable' | 'sessionId'>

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

export interface LearnerStore {
  recordAttempt(attempt: NewAttempt): Promise<Attempt>
  /** Every Attempt recorded, oldest first. */
  attempts(): Promise<Attempt[]>
  recordReport(report: NewReport): Promise<Report>
  /** Every Report made, oldest first. */
  reports(): Promise<Report[]>
}

const DATABASE_VERSION = 2
const ATTEMPTS = 'attempts'
const REPORTS = 'reports'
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
      lastAnsweredAt = Math.max(Date.now(), lastAnsweredAt + 1)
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
