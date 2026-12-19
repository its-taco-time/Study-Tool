import { useEffect, useState } from 'react'
import { Button } from '@/components/ui/button'
import type { AppUpdate } from './appUpdate'

/** Tells the learner a new version is ready. The app changes version only when the learner accepts. */
export function UpdatePrompt({ update }: { update: AppUpdate }) {
  const [ready, setReady] = useState(false)

  useEffect(() => update.onReady(() => setReady(true)), [update])

  if (!ready) return null

  return (
    <div
      role="status"
      className="fixed inset-x-4 bottom-4 z-50 mx-auto flex max-w-md items-center justify-between gap-4 rounded-xl bg-card p-4 text-sm text-card-foreground shadow-lg ring-1 ring-foreground/10"
    >
      <p className="font-medium">Update available</p>
      <div className="flex gap-2">
        <Button variant="ghost" onClick={() => setReady(false)}>
          Later
        </Button>
        <Button onClick={() => update.apply()}>Update</Button>
      </div>
    </div>
  )
}
