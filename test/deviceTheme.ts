/** jsdom has no `matchMedia`, so this stands in for the device's own light or dark setting. */
const query = Object.assign(new EventTarget(), { matches: false })

window.matchMedia = (media) => {
  if (media !== '(prefers-color-scheme: dark)') throw new Error(`The tests do not know the media query "${media}"`)
  return query as unknown as MediaQueryList
}

/** Turns the device's dark mode on or off, also while the app is open. */
export function setDeviceToDark(dark: boolean) {
  query.matches = dark
  query.dispatchEvent(new Event('change'))
}
