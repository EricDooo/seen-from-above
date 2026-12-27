import type { Point } from '../geometry.ts'
import type { Example } from './examples.ts'
import { maskFromRegion, traceOutline } from './mask.ts'
import type { Region } from './region.ts'
import { MASK_SIZE, outlineOfStrokes, type Stroke } from './strokes.ts'

/** Drawings that cover less of the board than this are too small to match, such as an accidental tap. */
const SMALLEST_SHARE = 0.012

/** What is on the drawing board: either lines drawn by hand, or a ready-made shape. */
export class Drawing {
  strokes = $state.raw<Stroke[]>([])
  /** The line being drawn right now. */
  current = $state.raw<Stroke | null>(null)
  example = $state.raw<Example | null>(null)
  /** A drawing that came with a shared link. */
  private shared = $state.raw<Region | null>(null)

  readonly outline = $derived.by(() => {
    const readyMade = this.example?.region ?? this.shared
    if (readyMade) return traceOutline(maskFromRegion(readyMade, MASK_SIZE))
    return outlineOfStrokes(this.strokes)
  })
  readonly isReadyMade = $derived(this.example !== null || this.shared !== null)
  readonly isTooSmall = $derived((this.outline?.area ?? 0) < MASK_SIZE * MASK_SIZE * SMALLEST_SHARE)

  clear() {
    this.strokes = []
    this.current = null
    this.example = null
    this.shared = null
  }

  useExample(example: Example) {
    this.clear()
    this.example = example
  }

  useShared(region: Region) {
    this.clear()
    this.shared = region
  }

  startStroke(point: Point) {
    if (this.isReadyMade) this.clear()
    this.current = [point]
  }

  extendStroke(points: Point[]) {
    if (!this.current) return
    const stroke = [...this.current]
    for (const point of points) {
      const last = stroke[stroke.length - 1]
      if (Math.hypot(point[0] - last[0], point[1] - last[1]) > 2) stroke.push(point)
    }
    this.current = stroke
  }

  endStroke() {
    if (!this.current) return
    this.strokes = [...this.strokes, this.current]
    this.current = null
  }

  undo() {
    this.strokes = this.strokes.slice(0, -1)
  }
}
