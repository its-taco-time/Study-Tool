import { Link } from 'react-router'
import { Button } from '@/components/ui/button'
import { paths } from './paths'

export function NotFoundScreen() {
  return (
    <div className="flex flex-col items-start gap-4">
      <h1 className="font-heading text-2xl font-semibold tracking-tight">Not found</h1>
      <p className="text-muted-foreground">This page does not exist.</p>
      <Button asChild>
        <Link to={paths.home()}>Go to Certifications</Link>
      </Button>
    </div>
  )
}
