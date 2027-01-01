import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { Button } from '@/components/ui/button'
import { useExamQuestions } from '@/content/useExamQuestions'
import { useRouteOutline } from '@/content/useLibrary'
import { paths } from './paths'

/**
 * Draws a screen of one Exam once that Exam's Questions are loaded. An address that
 * names no Exam is drawn at once, so the screen can say there is nothing there.
 */
export function WithQuestions({ children }: { children: ReactNode }) {
  const { outline } = useRouteOutline()
  const status = useExamQuestions(outline ? [outline] : [])

  if (status === 'ready') return children
  if (status === 'loading') return <p className="text-muted-foreground">Loading…</p>
  return (
    <div role="alert" className="flex flex-col items-start gap-4">
      <p>The Questions could not be loaded. Check your connection, then try again.</p>
      {/* Some browsers remember a failed load until the page is loaded again. */}
      <div className="flex gap-2">
        <Button onClick={() => window.location.reload()}>Try again</Button>
        <Button asChild variant="outline">
          <Link to={paths.home()}>Go to Certifications</Link>
        </Button>
      </div>
    </div>
  )
}
