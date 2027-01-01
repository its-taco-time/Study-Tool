import { useState } from 'react'
import { DndContext, DragOverlay, pointerWithin, useDraggable, useDroppable, type Announcements } from '@dnd-kit/core'
import { XIcon } from 'lucide-react'
import { cn } from 'cn'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import type { Matching, MatchingEntry } from '@/content/questions'
import { isRecord } from '@/content/shapes'
import type { AnsweringProps, InteractionType } from './interactionType'
import { useDragSensors } from './useDragSensors'

/** Where the learner placed options: target id → option id. */
type Placements = Record<string, string>

/** Matching: options placed on targets, with one Part per pair in the answer key. */
export const matching: InteractionType<Matching, Placements> = {
  Answering,
  Feedback,
  fits: (question, answer) =>
    isRecord(answer) &&
    Object.entries(answer).every(
      ([targetId, optionId]) =>
        question.targets.some((target) => target.id === targetId) &&
        question.options.some((option) => option.id === optionId),
    ),
  isComplete,
  parts: (question) => question.answer.length,
  score: (question, answer) => question.answer.filter((pair) => answer[pair.target] === pair.option).length,
}

/** Drop zone ids. Option and target ids may repeat each other, so each kind has its own prefix. */
const OPTIONS_ZONE = 'options'
const targetZone = (targetId: string) => `target:${targetId}`

function isComplete(question: Matching, answer: Placements) {
  return question.targets.every((target) => answer[target.id] !== undefined)
}

function Answering({ question, initialAnswer, onChange, onSubmit }: AnsweringProps<Matching, Placements>) {
  const [placements, setPlacements] = useState<Placements>(initialAnswer ?? {})
  /** The option picked to place by tap, click or keyboard. */
  const [picked, setPicked] = useState<string>()
  /** The option being dragged. */
  const [dragging, setDragging] = useState<string>()

  const sensors = useDragSensors()

  const optionText = (id: string) => question.options.find((option) => option.id === id)?.text ?? id
  const targetText = (id: string) => question.targets.find((target) => target.id === id)?.text ?? id
  const placedOn = (optionId: string) => Object.keys(placements).find((targetId) => placements[targetId] === optionId)
  const unplaced = question.options.filter((option) => placedOn(option.id) === undefined)
  const canSubmit = isComplete(question, placements)

  /** Puts the option on the target, or back with the unplaced options if no target is given. */
  function place(optionId: string, targetId?: string) {
    const next = { ...placements }
    const from = placedOn(optionId)
    if (from !== undefined) delete next[from]
    // Whatever was on the target goes back with the unplaced options.
    if (targetId !== undefined) next[targetId] = optionId
    setPlacements(next)
    onChange?.(next, isComplete(question, next))
    setPicked(undefined)
  }

  const announcements: Announcements = {
    onDragStart: ({ active }) => `Picked up ${optionText(String(active.id))}.`,
    onDragOver: ({ active, over }) =>
      over && over.id !== OPTIONS_ZONE
        ? `${optionText(String(active.id))} is over ${targetText(String(over.id).slice('target:'.length))}.`
        : undefined,
    onDragEnd: ({ active, over }) =>
      over && over.id !== OPTIONS_ZONE
        ? `${optionText(String(active.id))} placed on ${targetText(String(over.id).slice('target:'.length))}.`
        : `${optionText(String(active.id))} dropped.`,
    onDragCancel: ({ active }) => `${optionText(String(active.id))} dropped.`,
  }

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={pointerWithin}
      accessibility={{
        announcements,
        screenReaderInstructions: {
          draggable: 'Press Enter to pick this option, then choose a target to place it on.',
        },
      }}
      onDragStart={({ active }) => {
        setDragging(String(active.id))
        setPicked(undefined)
      }}
      onDragCancel={() => setDragging(undefined)}
      onDragEnd={({ active, over }) => {
        setDragging(undefined)
        if (!over) return
        const optionId = String(active.id)
        place(optionId, over.id === OPTIONS_ZONE ? undefined : String(over.id).slice('target:'.length))
      }}
    >
      <form
        className="flex flex-col gap-4"
        onSubmit={(event) => {
          event.preventDefault()
          if (canSubmit) onSubmit(placements)
        }}
      >
        <p className="text-sm text-muted-foreground">
          Drag each option onto its target, or pick an option and then pick where it goes.
        </p>

        <DropZone
          id={OPTIONS_ZONE}
          role="group"
          aria-label="Options"
          className="flex min-h-14 flex-wrap items-center gap-2 rounded-lg border border-dashed p-3"
        >
          {unplaced.map((option) => (
            <OptionChip
              key={option.id}
              option={option}
              picked={picked === option.id}
              dragging={dragging === option.id}
              onPick={() => setPicked(picked === option.id ? undefined : option.id)}
            />
          ))}
          {unplaced.length === 0 && <span className="text-sm text-muted-foreground">Every option is placed.</span>}
        </DropZone>

        <ul className="flex flex-col gap-2" aria-label="Targets">
          {question.targets.map((target) => {
            const placedId = placements[target.id]
            const placed = question.options.find((option) => option.id === placedId)
            return (
              <li key={target.id}>
                <DropZone
                  id={targetZone(target.id)}
                  role="group"
                  aria-label={target.text}
                  className="flex flex-col gap-2 rounded-lg border p-3 sm:flex-row sm:items-center sm:justify-between"
                >
                  <span className="font-medium">{target.text}</span>
                  <div className="flex min-h-9 flex-wrap items-center gap-2 sm:justify-end">
                    {placed ? (
                      <>
                        <OptionChip
                          option={placed}
                          picked={picked === placed.id}
                          dragging={dragging === placed.id}
                          onPick={() => setPicked(picked === placed.id ? undefined : placed.id)}
                        />
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon-sm"
                          aria-label={`Remove ${placed.text} from ${target.text}`}
                          onClick={() => place(placed.id)}
                        >
                          <XIcon />
                        </Button>
                      </>
                    ) : (
                      !picked && <span className="text-sm text-muted-foreground">Drop an option here</span>
                    )}
                    {picked !== undefined && picked !== placedId && (
                      <Button
                        type="button"
                        variant="outline"
                        // Long target text wraps, so the button stays on a phone's screen.
                        className="h-auto min-h-9 max-w-full shrink py-1.5 text-left whitespace-normal"
                        onClick={() => place(picked, target.id)}
                      >
                        Place {optionText(picked)} on {target.text}
                      </Button>
                    )}
                  </div>
                </DropZone>
              </li>
            )
          })}
        </ul>

        <Button type="submit" size="lg" className="self-start" disabled={!canSubmit}>
          Submit answer
        </Button>
      </form>

      <DragOverlay>{dragging !== undefined && <Chip className="shadow-lg">{optionText(dragging)}</Chip>}</DragOverlay>
    </DndContext>
  )
}

function DropZone({ id, className, ...props }: { id: string } & React.ComponentProps<'div'>) {
  const { setNodeRef, isOver } = useDroppable({ id })
  return (
    <div
      ref={setNodeRef}
      className={cn(className, 'transition-colors', isOver && 'border-primary bg-muted')}
      {...props}
    />
  )
}

function OptionChip({
  option,
  picked,
  dragging,
  onPick,
}: {
  option: MatchingEntry
  picked: boolean
  dragging: boolean
  onPick: () => void
}) {
  const { attributes, listeners, setNodeRef } = useDraggable({ id: option.id })
  return (
    <Chip
      ref={setNodeRef}
      {...attributes}
      {...listeners}
      // The chip is a real button: Enter and Space pick it.
      role={undefined}
      aria-pressed={picked}
      onClick={onPick}
      className={cn(picked && 'border-primary bg-muted ring-3 ring-ring/50', dragging && 'opacity-50')}
    >
      {option.text}
    </Chip>
  )
}

function Chip({ className, ...props }: React.ComponentProps<'button'>) {
  return (
    <Button
      type="button"
      variant="outline"
      className={cn('cursor-grab touch-manipulation active:cursor-grabbing', className)}
      {...props}
    />
  )
}

function Feedback({ question, answer }: { question: Matching; answer?: Placements }) {
  const optionText = (id: string | undefined) => question.options.find((option) => option.id === id)?.text ?? 'Nothing'

  return (
    <ul className="flex flex-col gap-2" aria-label="Pairs">
      {question.targets.map((target) => {
        const correctId = question.answer.find((pair) => pair.target === target.id)?.option
        const givenId = answer?.[target.id]
        const isCorrect = givenId === correctId
        return (
          <li
            key={target.id}
            className={cn(
              'flex flex-col gap-1 rounded-lg border p-3',
              isCorrect ? 'border-primary' : 'border-destructive',
            )}
          >
            <span className="font-medium">{target.text}</span>
            {isCorrect ? (
              <div className="flex flex-wrap items-center gap-2">
                <span>{optionText(givenId)}</span>
                <Badge>Correct match</Badge>
              </div>
            ) : (
              <>
                {answer && <span className="text-destructive">{`Your answer: ${optionText(givenId)}`}</span>}
                <span>{`Correct answer: ${optionText(correctId)}`}</span>
              </>
            )}
          </li>
        )
      })}
    </ul>
  )
}
