/** A count with its noun, such as "1 Exam" or "2 Exams". */
export function countText(count: number, noun: string) {
  return `${count} ${noun}${count === 1 ? '' : 's'}`
}
