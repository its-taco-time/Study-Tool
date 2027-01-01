/** Points earned out of those available: for one Question, or added up over several. */
export interface Points {
  pointsEarned: number
  pointsAvailable: number
}

export function totalPoints(scored: Points[]): Points {
  return {
    pointsEarned: scored.reduce((sum, { pointsEarned }) => sum + pointsEarned, 0),
    pointsAvailable: scored.reduce((sum, { pointsAvailable }) => sum + pointsAvailable, 0),
  }
}

/** Points as the learner reads them, such as "1 of 2 Points". */
export function pointsText({ pointsEarned, pointsAvailable }: Points) {
  return `${pointsEarned} of ${pointsAvailable} Point${pointsAvailable === 1 ? '' : 's'}`
}
