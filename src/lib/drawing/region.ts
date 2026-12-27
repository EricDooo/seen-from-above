import type { Point } from '../geometry.ts'

/**
 * A shape described by the question "is this spot inside it?", on a board of 400 by 400 with 0, 0 at the top left.
 * Simple regions can be put together into anything, which is how the example shapes are made.
 */
export type Region = (x: number, y: number) => boolean

export const BOARD = 400

/** Everything inside a closed line through these corners. */
export function polygon(corners: Point[]): Region {
  return (x, y) => {
    // Going right from the spot, crossing the edge an odd number of times means it started inside.
    let inside = false
    for (let i = 0, j = corners.length - 1; i < corners.length; j = i++) {
      const [ax, ay] = corners[i]
      const [bx, by] = corners[j]
      if (ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax) inside = !inside
    }
    return inside
  }
}

export function oval(centreX: number, centreY: number, radiusX: number, radiusY = radiusX): Region {
  return (x, y) => ((x - centreX) / radiusX) ** 2 + ((y - centreY) / radiusY) ** 2 <= 1
}

/** A thick line with round ends through these points. */
export function line(points: Point[], width: number): Region {
  return (x, y) =>
    points.some((point, i) => {
      if (i === 0) return false
      const [ax, ay] = point
      const [bx, by] = points[i - 1]
      const lengthSquared = (ax - bx) ** 2 + (ay - by) ** 2
      const along = ((x - bx) * (ax - bx) + (y - by) * (ay - by)) / lengthSquared
      const nearest = Math.max(0, Math.min(1, along))
      const dx = x - bx - nearest * (ax - bx)
      const dy = y - by - nearest * (ay - by)
      return Math.hypot(dx, dy) <= width / 2
    })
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
