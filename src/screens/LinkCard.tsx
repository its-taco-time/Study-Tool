import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { Card, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'

/** A Card the learner opens to go one level down the content hierarchy. */
export function LinkCard({
  to,
  title,
  description,
  leading,
  trailing,
}: {
  to: string
  title: string
  description?: ReactNode
  leading?: ReactNode
  trailing?: ReactNode
}) {
  return (
    <Link
      to={to}
      className="block rounded-xl outline-none transition-colors focus-visible:ring-3 focus-visible:ring-ring/50 [&:hover>div]:bg-muted/50"
    >
      <Card size="sm">
        <CardHeader className="flex items-center gap-3">
          {leading}
          <div className="flex min-w-0 flex-1 flex-col gap-1">
            <CardTitle>{title}</CardTitle>
            {description && <CardDescription>{description}</CardDescription>}
          </div>
          {trailing}
        </CardHeader>
      </Card>
    </Link>
  )
}
