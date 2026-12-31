/** Tells the learner that their saved data could not be read, and what that means on this screen. */
export function SavedDataUnavailable({ children }: { children?: React.ReactNode }) {
  return (
    <p role="alert" className="text-sm text-destructive">
      Your saved data could not be read on this device. {children}
    </p>
  )
}
