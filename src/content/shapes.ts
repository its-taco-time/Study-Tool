/**
 * Checks on the shape of data whose type is not known: content files, and answers saved by an
 * earlier version of the app. The build uses them too, so keep this module free of browser and Vite APIs.
 */

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

/** A string with something other than white space in it. */
export function isText(value: unknown): value is string {
  return typeof value === 'string' && value.trim() !== ''
}

export function isListOfStrings(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((each) => typeof each === 'string')
}

/** One or more strings, each with something other than white space in it. */
export function isTextList(value: unknown): value is string[] {
  return Array.isArray(value) && value.length > 0 && value.every(isText)
}

/** A number above zero. */
export function isPositive(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value > 0
}

/** A whole number above zero. */
export function isCount(value: unknown): value is number {
  return isPositive(value) && Number.isInteger(value)
}

/** The values that are in the list more than once, each given once. */
export function repeated(values: string[]): string[] {
  return [...new Set(values.filter((value, index) => values.indexOf(value) !== index))]
}
