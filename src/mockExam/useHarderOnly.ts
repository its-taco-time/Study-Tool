import { useState } from 'react'

// A setting of this device, like the theme, not learner data, so it is not in the learner store.
const STORAGE_KEY = 'study-tool-harder-only'

function saved(): boolean {
  try {
    return localStorage.getItem(STORAGE_KEY) === 'true'
  } catch {
    // The browser can block storage. Mock Exams then use every Question.
    return false
  }
}

/** Whether the learner wants new Mock Exams to draw from the harder Questions only. */
export function useHarderOnly(): [boolean, (harderOnly: boolean) => void] {
  const [harderOnly, setHarderOnly] = useState(saved)

  function choose(next: boolean) {
    setHarderOnly(next)
    try {
      localStorage.setItem(STORAGE_KEY, String(next))
    } catch {
      // The choice still holds while this screen is open.
    }
  }

  return [harderOnly, choose]
}
