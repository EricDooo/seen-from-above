import type { Point } from '../geometry.ts'

/**
 * A shape described by the question "is this spot inside it?", on a board of 400 by 400 with 0, 0 at the top left.
 * Simple regions can be put together into anything, which is how the example shapes are made.
 */
export type Region = (x: number, y: number) => boolean

export const BOARD = 400

/** Everything inside a closed line through these corners. */
export function polygon(corners: Point[]): Region {
  const { xs, ys } = coordinates(corners)
  return (x, y) => {
    // Going right from the spot, crossing the edge an odd number of times means it started inside.
    let inside = false
    for (let i = 0, j = xs.length - 1; i < xs.length; j = i++) {
      const passes = ys[i] > y !== ys[j] > y
      if (passes && x < ((xs[j] - xs[i]) * (y - ys[i])) / (ys[j] - ys[i]) + xs[i]) inside = !inside
    }
    return inside
  }
}

export function oval(centreX: number, centreY: number, radiusX: number, radiusY = radiusX): Region {
  return (x, y) => ((x - centreX) / radiusX) ** 2 + ((y - centreY) / radiusY) ** 2 <= 1
}

/** A thick line with round ends through these points. */
export function line(points: Point[], width: number): Region {
  const { xs, ys } = coordinates(points)
  const furthestSquared = (width / 2) ** 2
  return (x, y) => {
    for (let i = 1; i < xs.length; i++) {
      const lineX = xs[i] - xs[i - 1]
      const lineY = ys[i] - ys[i - 1]
      const fromStartX = x - xs[i - 1]
      const fromStartY = y - ys[i - 1]
      const along = (fromStartX * lineX + fromStartY * lineY) / (lineX ** 2 + lineY ** 2)
      const nearest = Math.max(0, Math.min(1, along))
      const dx = fromStartX - nearest * lineX
      const dy = fromStartY - nearest * lineY
      if (dx * dx + dy * dy <= furthestSquared) return true
    }
    return false
  }
}

/** A smooth closed shape through these points. */
export function blob(points: Point[]): Region {
  const at = (i: number) => points[(i + points.length) % points.length]
  return polygon(
    points.flatMap((_, i) =>
      steps(13, (t) => curvePoint(at(i - 1), at(i), at(i + 1), at(i + 2), t)).slice(0, 12),
    ),
  )
}

/** A shape given by how far its edge is from the middle of the board at each angle, clockwise from the top. */
export function aroundMiddle(radius: (angle: number) => number): Region {
  return polygon(
    steps(241, (t) => {
      const angle = t * 2 * Math.PI
      const r = radius(angle)
      return [200 + r * Math.sin(angle), 200 - r * Math.cos(angle)]
    }),
  )
}

export const anyOf =
  (...regions: Region[]): Region =>
  (x, y) =>
    regions.some((region) => region(x, y))

/** The shape and its mirror image, left to right. */
export const mirrored =
  (region: Region): Region =>
  (x, y) =>
    region(x, y) || region(BOARD - x, y)

/** `count` results for numbers evenly spread from 0 to 1. */
export function steps<T>(count: number, result: (t: number) => T): T[] {
  return Array.from({ length: count }, (_, i) => result(i / (count - 1)))
}

/** A spot on the smooth curve from b to c, with a and d as the points either side (a Catmull-Rom spline). */
function curvePoint(a: Point, b: Point, c: Point, d: Point, t: number): Point {
  const along = (i: 0 | 1) =>
    0.5 *
    (2 * b[i] +
      (c[i] - a[i]) * t +
      (2 * a[i] - 5 * b[i] + 4 * c[i] - d[i]) * t * t +
      (3 * b[i] - a[i] - 3 * c[i] + d[i]) * t ** 3)
  return [along(0), along(1)]
}

/** The x and y of each point as plain lists. Regions are asked about every pixel, and lists are far quicker than pairs. */
const coordinates = (points: Point[]) => ({
  xs: Float64Array.from(points, ([x]) => x),
  ys: Float64Array.from(points, ([, y]) => y),
})
