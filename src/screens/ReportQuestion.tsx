import { useId, useState } from 'react'
import { Button } from '@/components/ui/button'
import type { Question } from '@/content/questions'
import { useLearnerStore } from '@/storage/useLearnerStore'

type State = 'closed' | 'writing' | 'saving' | 'saved' | 'failed'

/** Lets the learner Report a Question that seems wrong or unclear, with a short note. */
export function ReportQuestion({ question }: { question: Question }) {
  const store = useLearnerStore()
  const noteId = useId()
  const [state, setState] = useState<State>('closed')
  const [note, setNote] = useState('')

  if (state === 'closed') {
    return (
      <div>
        <Button variant="outline" size="sm" onClick={() => setState('writing')}>
          Report Question
        </Button>
      </div>
    )
  }

  if (state === 'saved') return <p className="text-sm text-muted-foreground">Report saved. Thank you.</p>

  return (
    <form
      className="flex flex-col gap-2"
      onSubmit={(event) => {
        event.preventDefault()
        setState('saving')
        store.recordReport({ questionId: question.id, note: note.trim() }).then(
          () => setState('saved'),
          (error: unknown) => {
            console.error('Could not save the Report', error)
            setState('failed')
          },
        )
      }}
    >
      <label htmlFor={noteId} className="text-sm font-medium">
        Note
      </label>
      <textarea
        id={noteId}
        value={note}
        onChange={(event) => setNote(event.target.value)}
        placeholder="What seems wrong or unclear?"
        rows={3}
        className="rounded-lg border border-input bg-transparent px-3 py-2 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
      />
      {state === 'failed' && (
        <p role="alert" className="text-sm text-destructive">
          The Report could not be saved on this device. Try again.
        </p>
      )}
      <div className="flex gap-2">
        <Button type="submit" size="sm" disabled={note.trim() === '' || state === 'saving'}>
          Save Report
        </Button>
        <Button type="button" variant="ghost" size="sm" onClick={() => setState('closed')}>
          Cancel
        </Button>
      </div>
    </form>
  )
}
