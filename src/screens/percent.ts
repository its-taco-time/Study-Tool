/** A share from 0 to 1, as the learner reads it. */
export function percent(share: number) {
  return `${Math.round(share * 100)}%`
}
