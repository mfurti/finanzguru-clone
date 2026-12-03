/**
 * Chart readout by finger (016 US4). The chart libraries move their readout on mouse events
 * only; a finger drag sends pointer events instead and, without this, selects text. Attached
 * to a chart's wrapper it
 *
 * - sets the `chart-touch` class (no text selection, no callout, vertical swipes still scroll),
 * - forwards touch pointer moves as `mousemove` to the element under the finger, so the
 *   readout follows the finger point by point like the mouse pointer,
 * - ends the readout with `mouseout` when the finger is lifted or the gesture is cancelled.
 *
 * Mouse and pen input are left alone: the libraries handle them already.
 */
export const CHART_TOUCH_CLASS = 'chart-touch'

export function attachChartTouch(element: HTMLElement): () => void {
  element.classList.add(CHART_TOUCH_CLASS)
  let target: Element | null = null

  const forward = (event: PointerEvent, type: 'mousemove' | 'mouseout') => {
    const init: MouseEventInit = {
      bubbles: true,
      cancelable: true,
      clientX: event.clientX,
      clientY: event.clientY,
      screenX: event.screenX,
      screenY: event.screenY,
    }
    if (type === 'mousemove') {
      const under = document.elementFromPoint(event.clientX, event.clientY)
      target = under && element.contains(under) ? under : (target ?? element)
    }
    ;(target ?? element).dispatchEvent(new MouseEvent(type, init))
  }

  const onMove = (event: PointerEvent) => {
    if (event.pointerType !== 'touch') return
    forward(event, 'mousemove')
  }
  const onEnd = (event: PointerEvent) => {
    if (event.pointerType !== 'touch') return
    forward(event, 'mouseout')
    target = null
  }

  element.addEventListener('pointerdown', onMove)
  element.addEventListener('pointermove', onMove)
  element.addEventListener('pointerup', onEnd)
  element.addEventListener('pointercancel', onEnd)
  return () => {
    element.classList.remove(CHART_TOUCH_CLASS)
    element.removeEventListener('pointerdown', onMove)
    element.removeEventListener('pointermove', onMove)
    element.removeEventListener('pointerup', onEnd)
    element.removeEventListener('pointercancel', onEnd)
  }
}
