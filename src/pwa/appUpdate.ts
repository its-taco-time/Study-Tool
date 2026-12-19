/** A new version of the app, downloaded in the background and waiting for the learner to accept it. */
export interface AppUpdate {
  /** Calls the listener when a new version has downloaded. Returns a function that stops listening. */
  onReady(listener: () => void): () => void
  /** Switches to the new version and reloads the app. */
  apply(): void
}
