import { Button } from '@/components/ui/button'

/** Submits the answer on screen. It submits the form it is in, unless given a `type` and `onClick` of its own. */
export function SubmitAnswerButton(props: Pick<React.ComponentProps<typeof Button>, 'type' | 'disabled' | 'onClick'>) {
  return (
    <Button type="submit" size="lg" className="self-start" {...props}>
      Submit answer
    </Button>
  )
}
