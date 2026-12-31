/** Measures time used, in milliseconds, across any number of starts and stops. */
export interface Stopwatch {
  start(): void
  stop(): void
  used(): number
}

/** A stopped stopwatch that already shows `usedBefore`. */
export function newStopwatch(usedBefore: number): Stopwatch {
  let banked = usedBefore
  let startedAt: number | undefined
  const used = () => (startedAt === undefined ? banked : banked + Date.now() - startedAt)

  return {
    start() {
      startedAt ??= Date.now()
    },
    stop() {
      banked = used()
      startedAt = undefined
    },
    used,
  }
}

/** Time left as minutes and seconds, such as "89:05". */
export function clock(milliseconds: number) {
  const seconds = Math.max(0, Math.ceil(milliseconds / 1000))
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`
}
