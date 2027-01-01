import { useState, type KeyboardEvent } from 'react'
import { cn } from 'cn'
import { CrosshairIcon } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import type { Hotspot, HotspotImage, HotspotRegion } from '@/content/questions'
import { isRecord } from '@/content/shapes'
import type { AnsweringProps, InteractionType } from './interactionType'

/** A place the learner marked, in whole units of the image's size, measured from its top left. */
interface Mark {
  x: number
  y: number
}

/** Which way each arrow key moves the crosshair. */
const ARROWS: Partial<Record<string, Mark>> = {
  ArrowLeft: { x: -1, y: 0 },
  ArrowRight: { x: 1, y: 0 },
  ArrowUp: { x: 0, y: -1 },
  ArrowDown: { x: 0, y: 1 },
}

/** Hotspot: places marked on an image, with one Part per region in the answer key. */
export const hotspot: InteractionType<Hotspot, Mark[]> = {
  Answering,
  Feedback,
  fits: (question, answer) =>
    Array.isArray(answer) && answer.every((mark) => isMark(mark) && isInside(mark, { x: 0, y: 0, ...question.image })),
  isComplete,
  parts: (question) => question.regions.length,
  // The marks are in no order, and two marks in one region find it only once.
  score: (question, answer) =>
    question.regions.filter((region) => answer.some((mark) => isInside(mark, region))).length,
}

function isMark(value: unknown): value is Mark {
  return isRecord(value) && typeof value.x === 'number' && typeof value.y === 'number'
}

function isComplete(question: Hotspot, answer: Mark[]) {
  return answer.length === question.regions.length
}

function isInside(mark: Mark, region: Pick<HotspotRegion, 'x' | 'y' | 'width' | 'height'>) {
  return (
    mark.x >= region.x && mark.x < region.x + region.width && mark.y >= region.y && mark.y < region.y + region.height
  )
}

/** The nearest whole-unit place that is on the image. */
function onImage(image: HotspotImage, x: number, y: number): Mark {
  const clamp = (value: number, size: number) => Math.min(Math.max(Math.floor(value), 0), size - 1)
  return { x: clamp(x, image.width), y: clamp(y, image.height) }
}

/** Whether two marks are too close together to be meant as two: under 2% of the image apart. */
function isSamePlace(image: HotspotImage, a: Mark, b: Mark) {
  return Math.hypot(a.x - b.x, a.y - b.y) < 0.02 * Math.max(image.width, image.height)
}

function Answering({ question, initialAnswer, onChange, onSubmit }: AnsweringProps<Hotspot, Mark[]>) {
  const { image, regions } = question
  const [marks, setMarks] = useState<Mark[]>(initialAnswer ?? [])
  /** Where the arrow keys have moved the crosshair to. */
  const [crosshair, setCrosshair] = useState(() => onImage(image, image.width / 2, image.height / 2))
  const canSubmit = isComplete(question, marks)

  function change(next: Mark[]) {
    setMarks(next)
    onChange?.(next, isComplete(question, next))
  }

  function place(mark: Mark) {
    setCrosshair(mark)
    // A lone mark moves to the new place. With more, the learner chooses which one to remove.
    if (regions.length === 1) change([mark])
    // A double-click, or Enter held down, must not use up a second mark on the same place.
    else if (marks.length < regions.length && !marks.some((other) => isSamePlace(image, mark, other)))
      change([...marks, mark])
  }

  function moveCrosshair(event: KeyboardEvent) {
    const direction = ARROWS[event.key]
    // With these keys held, an arrow is a browser shortcut, such as Alt+Left to go back.
    if (!direction || event.altKey || event.ctrlKey || event.metaKey) return
    // The page must not scroll.
    event.preventDefault()
    const step = (size: number) => (event.shiftKey ? 1 : Math.max(1, Math.round(size * 0.02)))
    setCrosshair(
      onImage(image, crosshair.x + direction.x * step(image.width), crosshair.y + direction.y * step(image.height)),
    )
  }

  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={(event) => {
        event.preventDefault()
        if (canSubmit) onSubmit(marks)
      }}
    >
      <p className="text-sm text-muted-foreground">
        {regions.length === 1
          ? 'Click or tap the correct place on the image. To change it, click or tap somewhere else.'
          : `Click or tap ${regions.length} places on the image. To move a mark, remove it first.`}{' '}
        {/* A phone has no arrow keys. */}
        <span className="hidden pointer-fine:inline">
          With a keyboard, move the crosshair with the arrow keys and press Enter. Hold Shift for small steps.
        </span>
      </p>

      <button
        type="button"
        className="group relative w-full cursor-crosshair touch-manipulation rounded-lg outline-none focus-visible:ring-3 focus-visible:ring-ring"
        onKeyDown={moveCrosshair}
        onClick={(event) => {
          // Enter and Space click the button with no pointer, so no click count.
          if (event.detail === 0) return place(crosshair)
          const shown = event.currentTarget.getBoundingClientRect()
          place(
            onImage(
              image,
              ((event.clientX - shown.left) / shown.width) * image.width,
              ((event.clientY - shown.top) / shown.height) * image.height,
            ),
          )
        }}
      >
        <Picture image={image} />
        {marks.map((mark, index) => (
          <MarkPin key={index} image={image} mark={mark} number={index + 1} />
        ))}
        <CrosshairIcon
          aria-hidden
          style={position(image, crosshair)}
          className="absolute hidden size-8 -translate-1/2 rounded-full bg-white/70 text-blue-700 group-focus-visible:block"
        />
      </button>

      <div className="flex min-h-8 flex-wrap items-center gap-2">
        <p role="status" className="text-sm tabular-nums">
          {marks.length} of {regions.length} place{regions.length === 1 ? '' : 's'} marked
        </p>
        {regions.length > 1 &&
          marks.map((_, index) => (
            <Button
              key={index}
              type="button"
              variant="outline"
              size="sm"
              onClick={() => change(marks.filter((_, other) => other !== index))}
            >
              Remove mark {index + 1}
            </Button>
          ))}
      </div>

      <Button type="submit" size="lg" className="self-start" disabled={!canSubmit}>
        Submit answer
      </Button>
    </form>
  )
}

function Feedback({ question, answer }: { question: Hotspot; answer?: Mark[] }) {
  const { image, regions } = question
  const isFound = (region: HotspotRegion) => answer?.some((mark) => isInside(mark, region))

  return (
    <div className="flex flex-col gap-3">
      <div className="relative">
        <Picture image={image} />
        {regions.map((region, index) => (
          <div
            key={region.id}
            aria-hidden
            style={{ ...position(image, region), ...size(image, region) }}
            className="absolute rounded-sm border-3 border-green-700 bg-green-500/20"
          >
            <span className="absolute -top-3 -left-3 flex size-5 items-center justify-center rounded-sm bg-green-700 text-xs font-medium text-white">
              {regionLetter(index)}
            </span>
          </div>
        ))}
        {answer?.map((mark, index) => (
          <MarkPin
            key={index}
            image={image}
            mark={mark}
            number={index + 1}
            className={regions.some((region) => isInside(mark, region)) ? 'bg-green-700' : 'bg-red-700'}
          />
        ))}
      </div>
      <p className="text-sm text-muted-foreground">
        The outlined areas are the correct places.{answer && ' The numbered circles are your marks.'}
      </p>

      <ul className="flex flex-col gap-2" aria-label="Correct places">
        {regions.map((region, index) => (
          <li
            key={region.id}
            className={cn(
              'flex flex-wrap items-center gap-2 rounded-lg border p-3',
              isFound(region) ? 'border-primary' : 'border-destructive',
            )}
          >
            <span className="font-medium text-muted-foreground">{regionLetter(index)}.</span>
            <span>{region.text}</span>
            {answer && (
              <Badge variant={isFound(region) ? 'default' : 'destructive'}>
                {isFound(region) ? 'Found' : 'Not found'}
              </Badge>
            )}
          </li>
        ))}
      </ul>
    </div>
  )
}

/** The image, as wide as its container. The overlay colours are fixed, because the background is always white. */
function Picture({ image }: { image: HotspotImage }) {
  return (
    <img
      src={image.src}
      alt={image.alt}
      width={image.width}
      height={image.height}
      draggable={false}
      className="h-auto w-full rounded-lg bg-white select-none"
    />
  )
}

/** One of the learner's marks, centred on its place. */
function MarkPin({
  image,
  mark,
  number,
  className,
}: {
  image: HotspotImage
  mark: Mark
  number: number
  className?: string
}) {
  return (
    <span
      aria-hidden
      style={position(image, mark)}
      className={cn(
        'pointer-events-none absolute flex size-6 -translate-1/2 items-center justify-center rounded-full border-2 border-white bg-blue-700 text-xs font-medium text-white shadow-md',
        className,
      )}
    >
      {number}
    </span>
  )
}

function position(image: HotspotImage, { x, y }: Mark) {
  return { left: `${(x / image.width) * 100}%`, top: `${(y / image.height) * 100}%` }
}

function size(image: HotspotImage, { width, height }: HotspotRegion) {
  return { width: `${(width / image.width) * 100}%`, height: `${(height / image.height) * 100}%` }
}

/** What ties an outline on the image to its line in the list: A, B, C and so on. */
function regionLetter(index: number) {
  return String.fromCharCode('A'.charCodeAt(0) + index)
}
