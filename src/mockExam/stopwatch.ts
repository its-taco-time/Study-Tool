/**
 * Measures time used, in milliseconds, across any number of starts and stops. While it
 * runs, `used` must be read about every second: a longer gap means the device was
 * asleep, so most of that gap is not counted.
 */
export interface Stopwatch {
  start(): void
  stop(): void
  used(): number
}

/** The most time counted between two readings, in milliseconds. */
const LONGEST_GAP = 5000

/** A stopped stopwatch that already shows `usedBefore`. */
export function newStopwatch(usedBefore: number): Stopwatch {
  let total = usedBefore
  let lastRead: number | undefined

  function used() {
    if (lastRead === undefined) return total
    const now = Date.now()
    total += Math.min(Math.max(0, now - lastRead), LONGEST_GAP)
    lastRead = now
    return total
  }

  return {
    start() {
      lastRead ??= Date.now()
    },
    stop() {
      used()
      lastRead = undefined
    },
    used,
  }
}

/** Time left as minutes and seconds, such as "89:05". */
export function clock(milliseconds: number) {
  const seconds = Math.max(0, Math.ceil(milliseconds / 1000))
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`
}
