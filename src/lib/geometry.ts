/** A corner or point of an outline. */
export type Point = [x: number, y: number]

/** An outline with its middle at 0, 0 and an area of 1, so that outlines of any size can be compared. */
export interface Shape {
  /** x, y pairs, evenly spaced along the outline. */
  points: Float32Array
  perimeter: number
}

/** Turns any closed polygon into a `Shape` with `pointCount` points. Null if the polygon has no area. */
export function normalise(polygon: Point[], pointCount: number): Shape | null {
  const { area, centre } = areaAndCentre(polygon)
  if (area < 1e-9) return null

  const scale = 1 / Math.sqrt(area)
  const travelled = distancesAlong(polygon)
  const perimeter = travelled[polygon.length]
  const points = new Float32Array(pointCount * 2)

  let edge = 0
  for (let i = 0; i < pointCount; i++) {
    const target = (perimeter * i) / pointCount
    while (travelled[edge + 1] < target) edge++

    const edgeLength = travelled[edge + 1] - travelled[edge] || 1
    const along = (target - travelled[edge]) / edgeLength
    const [startX, startY] = polygon[edge]
    const [endX, endY] = polygon[(edge + 1) % polygon.length]
    points[2 * i] = (startX + (endX - startX) * along - centre[0]) * scale
    points[2 * i + 1] = (startY + (endY - startY) * along - centre[1]) * scale
  }
  return { points, perimeter: perimeter * scale }
}

/**
 * Which way the edge runs at each point, as unit vectors.
 * Always measured going round the same way, so two outlines can be compared whichever way they were drawn.
 */
export function edgeDirections(points: ArrayLike<number>, into: Float64Array): Float64Array {
  const count = points.length / 2
  const wayRound = Math.sign(doubleSignedArea(points)) || 1

  for (let i = 0; i < count; i++) {
    // Look two points either way, which smooths out small jags.
    const ahead = (i + 2) % count
    const behind = (i + count - 2) % count
    const x = points[2 * ahead] - points[2 * behind]
    const y = points[2 * ahead + 1] - points[2 * behind + 1]
    const length = wayRound * (Math.sqrt(x * x + y * y) || 1)
    into[2 * i] = x / length
    into[2 * i + 1] = y / length
  }
  return into
}

/** Twice the area inside x, y pairs. Negative if they go round the other way. */
export function doubleSignedArea(points: ArrayLike<number>): number {
  let total = 0
  for (let i = 0, previous = points.length - 2; i < points.length; previous = i, i += 2) {
    total += points[previous] * points[i + 1] - points[i] * points[previous + 1]
  }
  return total
}

/** The furthest any point gets from the middle, left-right or up-down. */
export function furthestReach(points: ArrayLike<number>): number {
  let reach = 0
  for (let i = 0; i < points.length; i++) reach = Math.max(reach, Math.abs(points[i]))
  return reach
}

export function areaAndCentre(polygon: Point[]): { area: number; centre: Point } {
  let doubled = 0
  let sumX = 0
  let sumY = 0
  for (let i = 0; i < polygon.length; i++) {
    const [x, y] = polygon[i]
    const [nextX, nextY] = polygon[(i + 1) % polygon.length]
    const cross = x * nextY - nextX * y
    doubled += cross
    sumX += (x + nextX) * cross
    sumY += (y + nextY) * cross
  }
  return { area: Math.abs(doubled) / 2, centre: [sumX / (3 * doubled), sumY / (3 * doubled)] }
}

/** How far along the outline each corner is. The last entry is the whole way round. */
function distancesAlong(polygon: Point[]): number[] {
  const travelled = [0]
  for (let i = 0; i < polygon.length; i++) {
    const [x, y] = polygon[i]
    const [nextX, nextY] = polygon[(i + 1) % polygon.length]
    travelled.push(travelled[i] + Math.hypot(nextX - x, nextY - y))
  }
  return travelled
}
