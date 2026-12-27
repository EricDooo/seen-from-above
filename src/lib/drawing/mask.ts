import type { Point } from '../geometry.ts'
import { BOARD, type Region } from './region.ts'

/** A square picture where every pixel is either ink (1) or empty (0). */
export interface Mask {
  size: number
  pixels: Uint8Array
}

/** The outline of a mask's biggest solid piece. */
export interface TracedOutline {
  /** In the mask's pixels. */
  polygon: Point[]
  /** In pixels. */
  area: number
  /** How many separate pieces there are, not counting specks. */
  pieces: number
}

const SPECK = 30

export function maskFromRegion(region: Region, size: number): Mask {
  const toBoard = (pixel: number) => ((pixel + 0.5) * BOARD) / size
  const pixels = Uint8Array.from({ length: size * size }, (_, i) =>
    region(toBoard(i % size), toBoard(Math.floor(i / size))) ? 1 : 0,
  )
  return { size, pixels }
}

/** Finds the biggest solid piece and follows its edge. Holes count as solid. Null if there is no ink. */
export function traceOutline(mask: Mask): TracedOutline | null {
  const { size } = mask
  const labels = new Uint16Array(size * size)
  const OUTSIDE = 1

  // Everything that can be reached from the border without crossing ink is outside.
  for (let i = 0; i < size; i++) {
    for (const edge of [i, (size - 1) * size + i, i * size, i * size + size - 1]) {
      flood(
        size,
        edge,
        (p) => !mask.pixels[p] && !labels[p],
        (p) => (labels[p] = OUTSIDE),
      )
    }
  }

  // The rest is solid. Give each piece its own label and remember the biggest.
  let label = OUTSIDE
  let pieces = 0
  let biggest = { label: 0, area: 0 }
  for (let i = 0; i < labels.length; i++) {
    if (labels[i]) continue
    const own = ++label
    const area = flood(
      size,
      i,
      (p) => !labels[p],
      (p) => (labels[p] = own),
    )
    if (area > SPECK) pieces++
    if (area > biggest.area) biggest = { label: own, area }
  }
  if (!biggest.area) return null

  return { polygon: followEdge(labels, size, biggest.label), area: biggest.area, pieces }
}

/** Marks every pixel connected to `start` that is still open, and returns how many there were. */
function flood(
  size: number,
  start: number,
  isOpen: (pixel: number) => boolean,
  mark: (pixel: number) => void,
): number {
  const waiting = [start]
  let count = 0
  while (waiting.length) {
    const pixel = waiting.pop()!
    if (!isOpen(pixel)) continue
    mark(pixel)
    count++
    const column = pixel % size
    if (column > 0) waiting.push(pixel - 1)
    if (column < size - 1) waiting.push(pixel + 1)
    if (pixel >= size) waiting.push(pixel - size)
    if (pixel < size * (size - 1)) waiting.push(pixel + size)
  }
  return count
}

/** The eight pixels around one, clockwise from the right. */
const NEIGHBOURS: Point[] = [
  [1, 0],
  [1, 1],
  [0, 1],
  [-1, 1],
  [-1, 0],
  [-1, -1],
  [0, -1],
  [1, -1],
]

/** Walks round the edge of a piece, always keeping it on the same side, until it is back at the start. */
function followEdge(labels: Uint16Array, size: number, label: number): Point[] {
  const isInside = (x: number, y: number) =>
    x >= 0 && y >= 0 && x < size && y < size && labels[y * size + x] === label

  const first = labels.indexOf(label)
  const start: Point = [first % size, Math.floor(first / size)]
  const edge: Point[] = []
  let [x, y] = start
  let heading = 6
  do {
    edge.push([x, y])
    const next = NEIGHBOURS.findIndex((_, turn) => {
      const [dx, dy] = NEIGHBOURS[(heading + turn) % 8]
      return isInside(x + dx, y + dy)
    })
    if (next < 0) break // a single pixel
    const direction = (heading + next) % 8
    x += NEIGHBOURS[direction][0]
    y += NEIGHBOURS[direction][1]
    heading = (direction + 6) % 8
  } while ((x !== start[0] || y !== start[1]) && edge.length < 4 * size * size)
  return edge
}
