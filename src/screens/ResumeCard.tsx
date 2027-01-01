import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardTitle } from '@/components/ui/card'

/** Offers an unfinished session, to resume or discard. */
export function ResumeCard({
  id,
  title,
  description,
  onResume,
  onDiscard,
}: {
  /** Names the section by its title. */
  id: string
  title: string
  description: React.ReactNode
  onResume: () => void
  onDiscard: () => void
}) {
  return (
    <section aria-labelledby={id}>
      <Card>
        <CardContent className="flex flex-col gap-3">
          <div className="flex flex-col gap-1">
            <CardTitle id={id}>{title}</CardTitle>
            <CardDescription>{description}</CardDescription>
          </div>
          <div className="flex gap-2">
            <Button onClick={onResume}>Resume</Button>
            <Button variant="outline" onClick={onDiscard}>
              Discard
            </Button>
          </div>
        </CardContent>
      </Card>
    </section>
  )
}
