import type { Point } from '../geometry.ts'
import { traceOutline, type Mask, type TracedOutline } from './mask.ts'
import { BOARD } from './region.ts'

/** The line drawn between pressing down and letting go, on a board of 400 by 400. */
export type Stroke = Point[]

/** Drawings are traced on a picture this many pixels across. */
export const MASK_SIZE = 200

const THIN = 8
const THICK = 44

/** True if the line ends near where it began, so it was meant as an outline. */
export function isClosed(stroke: Stroke): boolean {
  let length = 0
  for (let i = 1; i < stroke.length; i++) length += distance(stroke[i], stroke[i - 1])
  return length > 60 && distance(stroke[0], stroke[stroke.length - 1]) < Math.max(30, length * 0.15)
}

/** The outline of everything drawn so far. */
export function outlineOfStrokes(strokes: Stroke[]): TracedOutline | null {
  if (!strokes.length) return null

  const thin = inkStrokes(strokes, THIN)
  const outline = traceOutline(thin)
  if (!outline || strokes.every(isClosed)) return outline

  // Loose lines that don't enclose anything are the drawing themselves, so make them thick enough to have a shape.
  const inkUsed = thin.pixels.reduce((total, pixel) => total + pixel, 0)
  const enclosesSomething = outline.area >= inkUsed * 1.8
  return enclosesSomething ? outline : traceOutline(inkStrokes(strokes, THICK))
}

/** Adds a stroke to the canvas path. */
export function followStroke(
  context: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
  stroke: Stroke,
) {
  context.beginPath()
  for (const [x, y] of stroke) context.lineTo(x, y)
  if (stroke.length === 1) context.lineTo(stroke[0][0] + 0.1, stroke[0][1]) // a dot
}

/** Draws the strokes as a mask: closed ones filled in, open ones as lines of this width. */
function inkStrokes(strokes: Stroke[], width: number): Mask {
  const context = new OffscreenCanvas(MASK_SIZE, MASK_SIZE).getContext('2d', {
    willReadFrequently: true,
  })!
  context.scale(MASK_SIZE / BOARD, MASK_SIZE / BOARD)
  context.lineCap = context.lineJoin = 'round'

  for (const stroke of strokes) {
    followStroke(context, stroke)
    const closed = isClosed(stroke)
    if (closed) {
      context.closePath()
      context.fill()
    }
    context.lineWidth = closed ? 6 : width
    context.stroke()
  }

  const { data } = context.getImageData(0, 0, MASK_SIZE, MASK_SIZE)
  const pixels = Uint8Array.from({ length: MASK_SIZE * MASK_SIZE }, (_, i) =>
    data[4 * i + 3] > 127 ? 1 : 0,
  )
  return { size: MASK_SIZE, pixels }
}

const distance = (a: Point, b: Point) => Math.hypot(a[0] - b[0], a[1] - b[1])
