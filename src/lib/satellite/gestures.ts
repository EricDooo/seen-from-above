import type { Point } from '../geometry.ts'

interface Moves {
  /** The visitor touched the photo. */
  onstart: () => void
  /** In pixels. */
  onmove: (right: number, down: number) => void
  /** One level more makes everything twice as big. `around` is in pixels from the middle. */
  onzoom: (levels: number, around: Point) => void
}

const LEVELS_PER_WHEEL_PIXEL = 1 / 300
/** Some mice send hundreds of pixels at once. */
const MOST_LEVELS_AT_ONCE = 0.5

/** Moving the photo by dragging, and zooming with the wheel or two fingers. */
export function followGestures(canvas: HTMLCanvasElement, { onstart, onmove, onzoom }: Moves) {
  const fingers = new Map<number, Point>()

  const middleOf = (points: Point[]): Point => [
    points.reduce((sum, [x]) => sum + x, 0) / points.length,
    points.reduce((sum, [, y]) => sum + y, 0) / points.length,
  ]
  const spreadOf = ([a, b]: Point[]) => (b ? Math.hypot(a[0] - b[0], a[1] - b[1]) : 0)
  const fromMiddle = ([x, y]: Point): Point => {
    const box = canvas.getBoundingClientRect()
    return [x - box.left - box.width / 2, y - box.top - box.height / 2]
  }

  canvas.onpointerdown = (event) => {
    if (fingers.size === 2) return
    onstart()
    fingers.set(event.pointerId, [event.clientX, event.clientY])
    canvas.setPointerCapture(event.pointerId)
  }
  canvas.onpointermove = (event) => {
    if (!fingers.has(event.pointerId)) return
    const before = [...fingers.values()]
    fingers.set(event.pointerId, [event.clientX, event.clientY])
    const after = [...fingers.values()]

    const [fromX, fromY] = middleOf(before)
    const [toX, toY] = middleOf(after)
    onmove(toX - fromX, toY - fromY)
    if (after.length === 2 && spreadOf(before) && spreadOf(after)) {
      onzoom(Math.log2(spreadOf(after) / spreadOf(before)), fromMiddle([toX, toY]))
    }
  }
  canvas.onpointerup = canvas.onpointercancel = (event) => fingers.delete(event.pointerId)

  canvas.onwheel = (event) => {
    event.preventDefault()
    onstart()
    const levels = -event.deltaY * (event.deltaMode ? 20 : 1) * LEVELS_PER_WHEEL_PIXEL
    const limited = Math.max(-MOST_LEVELS_AT_ONCE, Math.min(MOST_LEVELS_AT_ONCE, levels))
    onzoom(limited, fromMiddle([event.clientX, event.clientY]))
  }
}
