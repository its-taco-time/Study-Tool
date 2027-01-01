import { Link, Outlet } from 'react-router'
import { Button } from '@/components/ui/button'
import { useExamQuestions } from '@/content/useExamQuestions'
import { useRouteOutline } from '@/content/useLibrary'
import { LoadFailed } from './LoadFailed'
import { paths } from './paths'

/**
 * Draws a screen of one Exam once that Exam's Questions are loaded. An address that
 * names no Exam is drawn at once, so the screen can say there is nothing there.
 */
export function WithQuestions() {
  const { outline } = useRouteOutline()
  const status = useExamQuestions(outline ? [outline] : [])

  if (status === 'ready') return <Outlet />
  if (status === 'loading') return <p className="text-muted-foreground">Loading…</p>
  return (
    <LoadFailed message="The Questions could not be loaded. Check your connection, then try again.">
      <Button asChild variant="outline">
        <Link to={paths.home()}>Go to Certifications</Link>
      </Button>
    </LoadFailed>
  )
}
