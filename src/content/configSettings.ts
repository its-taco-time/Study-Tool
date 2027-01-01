/**
 * What a config form's fields hold and when that is correct. The form and the Question Bank check
 * share these rules, so keep this module free of browser and Vite APIs too.
 */

import type { ConfigField, ConfigSetting } from './questions'

/** What a field holds: typed text, the id of a dropdown's option, or whether a toggle is on. */
export type FieldValue = ConfigSetting['value']

/** What a field holds before the learner changes it. A field with nothing set holds empty text. */
export function initialValue(field: ConfigField): FieldValue {
  return field.initial ?? (field.type === 'toggle' ? false : '')
}

/** Whether a field holds its correct value. Spaces around text do not count: a phone's keyboard often adds one. */
export function isCorrect(setting: ConfigSetting, given: FieldValue | undefined): boolean {
  return trimmed(given) === trimmed(setting.value)
}

/** Why a field cannot hold a value, or undefined if it can. */
export function valueMismatch(field: ConfigField, value: unknown): string | undefined {
  if (field.type === 'toggle') return typeof value === 'boolean' ? undefined : 'is not true or false'
  if (field.type === 'text') return typeof value === 'string' ? undefined : 'is not text'
  return field.options.some((option) => option.id === value) ? undefined : 'is not one of its options'
}

function trimmed(value: FieldValue | undefined) {
  return typeof value === 'string' ? value.trim() : value
}
