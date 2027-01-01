import { useState } from 'react'
import { DndContext, closestCenter, type Announcements } from '@dnd-kit/core'
import { SortableContext, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable'
import { ArrowDownIcon, ArrowUpIcon } from 'lucide-react'
import { cn } from 'cn'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import type { Ordering } from '@/content/questions'
import { isListOfStrings } from '@/content/shapes'
import type { AnsweringProps, InteractionType } from './interactionType'
import { useDragSensors } from './useDragSensors'

/** The ids of all the items, in the order the learner put them. */
type ItemIds = string[]

/** Ordering: items put in sequence, with one Part per item, correct only in its exact position. */
export const ordering: InteractionType<Ordering, ItemIds> = {
  Answering,
  Feedback,
  // An order is whole: it has every item once.
  fits: (question, answer) =>
    isListOfStrings(answer) &&
    answer.length === question.items.length &&
    question.items.every((item) => answer.includes(item.id)),
  // The items are in some order from the start.
  isComplete: () => true,
  parts: (question) => question.answer.length,
  score: (question, answer) => question.answer.filter((id, position) => answer[position] === id).length,
}

function Answering({ question, initialAnswer, onChange, onSubmit }: AnsweringProps<Ordering, ItemIds>) {
  const [order, setOrder] = useState<ItemIds>(initialAnswer ?? question.items.map((item) => item.id))

  /** What a screen reader says after a button moves an item. */
  const [moved, setMoved] = useState('')

  const sensors = useDragSensors()

  const itemText = (id: string) => question.items.find((item) => item.id === id)?.text ?? id
  const movedText = (id: string, to: number) => `${itemText(id)} moved to position ${to + 1} of ${order.length}.`

  /** Moves an item with a button, which does nothing at the end of the list. */
  function move(id: string, to: number) {
    if (to < 0 || to >= order.length) return
    reorder(id, to)
    setMoved(movedText(id, to))
  }

  function reorder(id: string, to: number) {
    const next = order.filter((other) => other !== id)
    next.splice(to, 0, id)
    setOrder(next)
    onChange?.(next, true)
  }

  const announcements: Announcements = {
    onDragStart: ({ active }) => `Picked up ${itemText(String(active.id))}.`,
    onDragOver: ({ active, over }) =>
      over ? `${itemText(String(active.id))} is over position ${order.indexOf(String(over.id)) + 1}.` : undefined,
    onDragEnd: ({ active, over }) =>
      over ? movedText(String(active.id), order.indexOf(String(over.id))) : `${itemText(String(active.id))} dropped.`,
    onDragCancel: ({ active }) => `${itemText(String(active.id))} dropped.`,
  }

  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={(event) => {
        event.preventDefault()
        onSubmit(order)
      }}
    >
      <p className="text-sm text-muted-foreground">
        Drag the items into the correct order, or move them with the arrow buttons. On a touch screen, press and hold an
        item to drag it.
      </p>

      <DndContext
        sensors={sensors}
        collisionDetection={closestCenter}
        accessibility={{ announcements }}
        onDragStart={() => setMoved('')}
        onDragEnd={({ active, over }) => {
          if (over && over.id !== active.id) reorder(String(active.id), order.indexOf(String(over.id)))
        }}
      >
        <SortableContext items={order} strategy={verticalListSortingStrategy}>
          <ol className="flex flex-col gap-2" aria-label="Items">
            {order.map((id, position) => (
              <SortableRow key={id} id={id}>
                <span className="flex-1">{itemText(id)}</span>
                <MoveButton
                  label={`Move ${itemText(id)} up`}
                  atEnd={position === 0}
                  onMove={() => move(id, position - 1)}
                >
                  <ArrowUpIcon />
                </MoveButton>
                <MoveButton
                  label={`Move ${itemText(id)} down`}
                  atEnd={position === order.length - 1}
                  onMove={() => move(id, position + 1)}
                >
                  <ArrowDownIcon />
                </MoveButton>
              </SortableRow>
            ))}
          </ol>
        </SortableContext>
      </DndContext>
      <p role="status" className="sr-only">
        {moved}
      </p>
      <Button type="submit" size="lg" className="self-start">
        Submit answer
      </Button>
    </form>
  )
}

/** An item's row, which can be dragged by any part of it. The move buttons serve the keyboard. */
function SortableRow({ id, children }: { id: string; children: React.ReactNode }) {
  const { listeners, setNodeRef, transform, transition, isDragging, newIndex } = useSortable({ id })
  return (
    <li
      ref={setNodeRef}
      {...listeners}
      // The row only moves up and down.
      style={{ transform: transform ? `translateY(${transform.y}px)` : undefined, transition }}
      className={cn(
        'flex cursor-grab touch-manipulation items-center gap-3 rounded-lg border bg-card p-3 select-none active:cursor-grabbing',
        isDragging && 'relative z-10 border-primary bg-muted shadow-lg',
      )}
    >
      {/* During a drag, the position the item would have if it were dropped now. */}
      <PositionNumber position={newIndex} />
      {children}
    </li>
  )
}

function MoveButton({
  label,
  atEnd,
  onMove,
  children,
}: {
  label: string
  /** The item is already as far as this button moves it. */
  atEnd: boolean
  onMove: () => void
  children: React.ReactNode
}) {
  return (
    <Button
      type="button"
      variant="ghost"
      size="icon"
      aria-label={label}
      // Not `disabled`, which would drop keyboard focus when an item reaches the end.
      aria-disabled={atEnd}
      className={cn(atEnd && 'opacity-50')}
      onClick={onMove}
    >
      {children}
    </Button>
  )
}

function Feedback({ question, answer }: { question: Ordering; answer?: ItemIds }) {
  const itemText = (id: string | undefined) => question.items.find((item) => item.id === id)?.text ?? 'Nothing'

  return (
    <ol className="flex flex-col gap-2" aria-label="Order">
      {question.answer.map((correctId, position) => {
        const givenId = answer?.[position]
        const isCorrect = givenId === correctId
        return (
          <li
            key={correctId}
            className={cn('flex gap-3 rounded-lg border p-3', isCorrect ? 'border-primary' : 'border-destructive')}
          >
            <PositionNumber position={position} />
            {isCorrect ? (
              <div className="flex flex-wrap items-center gap-2">
                <span>{itemText(givenId)}</span>
                <Badge>Correct position</Badge>
              </div>
            ) : (
              <div className="flex flex-col gap-1">
                {answer && <span className="text-destructive">{`Your answer: ${itemText(givenId)}`}</span>}
                <span>{`Correct answer: ${itemText(correctId)}`}</span>
              </div>
            )}
          </li>
        )
      })}
    </ol>
  )
}

function PositionNumber({ position }: { position: number }) {
  return <span className="font-medium text-muted-foreground tabular-nums">{position + 1}.</span>
}
