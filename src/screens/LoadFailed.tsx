import type { ReactNode } from 'react'
import { Button } from '@/components/ui/button'

/** Says that Questions could not be loaded, and offers to try again. `children` are other ways on. */
export function LoadFailed({ message, children }: { message: string; children: ReactNode }) {
  return (
    <div role="alert" className="flex flex-col items-start gap-4">
      <p>{message}</p>
      <div className="flex gap-2">
        {/* Some browsers remember a failed load until the page is loaded again. */}
        <Button onClick={() => window.location.reload()}>Try again</Button>
        {children}
      </div>
    </div>
  )
}
