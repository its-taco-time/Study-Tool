import { useLayoutEffect, useState } from 'react'

/** What the learner chose. `system` follows the device's own light or dark setting. */
export type Theme = 'system' | 'light' | 'dark'

// index.html reads this too, so that the page has its theme before the app has loaded.
const STORAGE_KEY = 'study-tool-theme'

function savedTheme(): Theme {
  try {
    const saved = localStorage.getItem(STORAGE_KEY)
    return saved === 'light' || saved === 'dark' ? saved : 'system'
  } catch {
    // The browser can block storage. The app then follows the device.
    return 'system'
  }
}

function saveTheme(theme: Theme) {
  try {
    localStorage.setItem(STORAGE_KEY, theme)
  } catch {
    // The choice still holds until the app is closed.
  }
}

/** Keeps the page in the learner's theme, and follows the device while that is their choice. */
export function useTheme(): [Theme, (theme: Theme) => void] {
  const [theme, setTheme] = useState(savedTheme)

  // Before the browser paints, so that no screen shows in the wrong theme first.
  useLayoutEffect(() => {
    const device = window.matchMedia('(prefers-color-scheme: dark)')
    const apply = () =>
      document.documentElement.classList.toggle('dark', theme === 'dark' || (theme === 'system' && device.matches))
    apply()
    device.addEventListener('change', apply)
    return () => device.removeEventListener('change', apply)
  }, [theme])

  function chooseTheme(next: Theme) {
    setTheme(next)
    saveTheme(next)
  }

  return [theme, chooseTheme]
}
