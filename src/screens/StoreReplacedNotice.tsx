import { useEffect, useState } from 'react'
import { Button } from '@/components/ui/button'
import { useLearnerStore } from '@/storage/useLearnerStore'

/** Tells the learner that this tab can no longer save, as soon as another tab takes over the saved data. */
export function StoreReplacedNotice() {
  const store = useLearnerStore()
  const [replaced, setReplaced] = useState(false)

  useEffect(() => store.onReplaced(() => setReplaced(true)), [store])

  if (!replaced) return null

  return (
    <div
      role="alert"
      className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-destructive p-3 text-sm"
    >
      <p>
        Your saved data is now in use by a newer version of the app in another tab, so this one can no longer save your
        answers.
      </p>
      <Button variant="outline" onClick={() => window.location.reload()}>
        Reload
      </Button>
    </div>
  )
}
