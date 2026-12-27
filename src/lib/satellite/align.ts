import { doubleSignedArea, type Point } from '../geometry.ts'

/**
 * The map and the satellite photo are often a few metres apart. This finds the small shift that best puts an
 * outline on what the photo shows: the one where the colours just inside and just outside its edge differ the
 * most clearly, all the way round.
 */

export interface Picture {
  /** Red, green, blue and opacity of each pixel. */
  data: ArrayLike<number>
  width: number
  height: number
}

export interface Shift {
  dx: number
  dy: number
  /** How clearly the outline separates inside from outside, without the shift and with it. */
  before: number
  after: number
}

/** `outline` is x, y pairs in the picture's pixels. `furthest` is the longest shift to try, in pixels. */
export function findShift(picture: Picture, outline: number[], furthest: number): Shift {
  const { inside, outside } = bothSidesOfEdge(outline)
  const before = clearness(picture, inside, outside, 0, 0)
  let best = { dx: 0, dy: 0, after: before, rank: before }

  const attempt = (dx: number, dy: number) => {
    const distance = Math.hypot(dx, dy)
    if (distance > furthest) return
    const after = clearness(picture, inside, outside, dx, dy)
    const rank = after * (1 - 0.35 * (distance / furthest) ** 2) // prefer shorter shifts
    if (rank > best.rank) best = { dx, dy, after, rank }
  }

  // Try a grid of shifts, then smaller and smaller steps around the best one.
  const gridStep = Math.max(1, furthest / 24)
  for (let dy = -furthest; dy <= furthest; dy += gridStep) {
    for (let dx = -furthest; dx <= furthest; dx += gridStep) attempt(dx, dy)
  }
  for (let step = gridStep / 2; step > 0.2; step /= 2) {
    const { dx, dy } = best
    for (const x of [-step, 0, step]) for (const y of [-step, 0, step]) attempt(dx + x, dy + y)
  }
  return { dx: best.dx, dy: best.dy, before, after: best.after }
}

/**
 * Whether to believe a shift. The further it goes, in metres and compared with the place itself, the clearer the
 * photo has to be. A long shift also needs more proof if the outline already fitted fairly well where it was.
 * Otherwise a building's outline can end up on its shadow.
 */
export function isBelievable(shift: Shift, placeSize: number, pixelsPerMetre: number): boolean {
  const metres = Math.hypot(shift.dx, shift.dy) / pixelsPerMetre
  const improvement = shift.after - shift.before * Math.min(0.5, metres / 16)
  return improvement > 0.45 + 0.07 * metres + (0.8 * metres) / placeSize
}

/** Points a little inside and a little outside the edge, next to every point of the outline. */
function bothSidesOfEdge(outline: number[]): { inside: Point[]; outside: Point[] } {
  const doubled = doubleSignedArea(outline)
  const offset = Math.max(1.5, Math.min(6, Math.sqrt(Math.abs(doubled) / 2) * 0.09))
  const count = outline.length / 2
  const inside: Point[] = []
  const outside: Point[] = []

  for (let i = 0; i < count; i++) {
    const next = (i + 1) % count
    const previous = (i + count - 1) % count
    const alongX = outline[2 * next] - outline[2 * previous]
    const alongY = outline[2 * next + 1] - outline[2 * previous + 1]
    const length = Math.hypot(alongX, alongY) * Math.sign(doubled) || 1
    const inwardX = (-alongY / length) * offset
    const inwardY = (alongX / length) * offset
    const x = outline[2 * i]
    const y = outline[2 * i + 1]
    inside.push([x + inwardX, y + inwardY])
    outside.push([x - inwardX, y - inwardY])
  }
  return { inside, outside }
}

/** The average colour step across the edge, compared with how uneven that step is. */
function clearness(
  picture: Picture,
  inside: Point[],
  outside: Point[],
  dx: number,
  dy: number,
): number {
  const average = [0, 0, 0]
  let averageSquare = 0
  for (let i = 0; i < inside.length; i++) {
    for (let colour = 0; colour < 3; colour++) {
      const step =
        colourAt(picture, inside[i][0] + dx, inside[i][1] + dy, colour) -
        colourAt(picture, outside[i][0] + dx, outside[i][1] + dy, colour)
      average[colour] += step / inside.length
      averageSquare += (step * step) / inside.length
    }
  }
  const step = average[0] ** 2 + average[1] ** 2 + average[2] ** 2
  const unevenness = averageSquare - step
  return Math.sqrt(step / (unevenness + 150))
}

/** One colour at a spot between pixels, blended from the four around it. */
function colourAt({ data, width, height }: Picture, x: number, y: number, colour: number): number {
  x = Math.max(0, Math.min(width - 1.001, x))
  y = Math.max(0, Math.min(height - 1.001, y))
  const column = Math.floor(x)
  const row = Math.floor(y)
  const right = x - column
  const down = y - row
  const pixel = (row * width + column) * 4 + colour
  const above = data[pixel] * (1 - right) + data[pixel + 4] * right
  const below = data[pixel + 4 * width] * (1 - right) + data[pixel + 4 * width + 4] * right
  return above * (1 - down) + below * down
}
