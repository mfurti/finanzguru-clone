import { describe, expect, it, vi } from 'vitest'
import { attachChartTouch, CHART_TOUCH_CLASS } from '~/utils/chart-touch'

function pointer(type: string, pointerType: string, clientX = 40, clientY = 20): PointerEvent {
  return new PointerEvent(type, { bubbles: true, pointerType, clientX, clientY })
}

describe('chart readout by finger (016 US4)', () => {
  it('marks the chart so a drag selects no text', () => {
    const element = document.createElement('div')
    const detach = attachChartTouch(element)
    expect(element.classList.contains(CHART_TOUCH_CLASS)).toBe(true)
    detach()
    expect(element.classList.contains(CHART_TOUCH_CLASS)).toBe(false)
  })

  it('turns a finger drag into mouse moves at the finger and ends with mouseout', () => {
    const element = document.createElement('div')
    document.body.append(element)
    const moves: number[] = []
    const out = vi.fn()
    element.addEventListener('mousemove', (event) => moves.push(event.clientX))
    element.addEventListener('mouseout', out)
    const detach = attachChartTouch(element)

    element.dispatchEvent(pointer('pointerdown', 'touch', 10))
    element.dispatchEvent(pointer('pointermove', 'touch', 30))
    element.dispatchEvent(pointer('pointermove', 'touch', 55))
    expect(moves).toEqual([10, 30, 55])
    element.dispatchEvent(pointer('pointerup', 'touch', 55))
    expect(out).toHaveBeenCalledOnce()

    detach()
    element.remove()
  })

  it('leaves mouse and pen input to the chart library', () => {
    const element = document.createElement('div')
    const moved = vi.fn()
    element.addEventListener('mousemove', moved)
    const detach = attachChartTouch(element)
    element.dispatchEvent(pointer('pointermove', 'mouse'))
    element.dispatchEvent(pointer('pointermove', 'pen'))
    expect(moved).not.toHaveBeenCalled()
    detach()
  })
})
