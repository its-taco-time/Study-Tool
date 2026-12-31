import { MouseSensor, TouchSensor, useSensor, useSensors } from '@dnd-kit/core'

/** How a drag starts, the same for every Interaction Type answered by drag-and-drop. */
export function useDragSensors() {
  return useSensors(
    // A short move starts a drag, so a click still works as a click.
    useSensor(MouseSensor, { activationConstraint: { distance: 5 } }),
    // A press and hold starts a drag, so a swipe still scrolls the page.
    useSensor(TouchSensor, { activationConstraint: { delay: 200, tolerance: 8 } }),
  )
}
