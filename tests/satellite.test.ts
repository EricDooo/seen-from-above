import { describe, expect, test } from 'bun:test'
import { EXAMPLES } from '#lib/drawing/examples.ts'
import { maskFromRegion, traceOutline } from '#lib/drawing/mask.ts'
import { polygon } from '#lib/drawing/region.ts'
import { normalise } from '#lib/geometry.ts'
import { findShift, isBelievable, type Picture } from '#lib/satellite/align.ts'
import { Flight } from '#lib/satellite/flight.ts'
import { between, placementOnPaper, placementOnPlace } from '#lib/satellite/placement.ts'
import type { Place } from '#lib/search/places.ts'
import {
  mapPosition,
  pixelsPerMetre,
  tilesInView,
  zoomForScale,
  type View,
} from '#lib/satellite/view.ts'

describe('lining the outline up with the photo', () => {
  const SIZE = 120
  const star = traceOutline(maskFromRegion(EXAMPLES[0].region, SIZE))!
  const outline = Array.from(normalise(star.polygon, 96)!.points, (v) => 60 + v * 17)

  /** A noisy picture with a bright star this far from where the map says it is. */
  function photo(brightness: number, right: number, down: number): Picture {
    const solid = polygon(
      Array.from({ length: outline.length / 2 }, (_, i) => [outline[2 * i], outline[2 * i + 1]]),
    )
    let seed = 7
    const data = Array.from({ length: SIZE * SIZE * 4 }, (_, i) => {
      seed = (seed * 16807) % 2147483647
      const pixel = Math.floor(i / 4)
      const x = pixel % SIZE
      const y = Math.floor(pixel / SIZE)
      return 90 + (seed % 40) + (solid(x - right, y - down) ? brightness : 0)
    })
    return { data, width: SIZE, height: SIZE }
  }

  test('finds a star that the photo shows somewhere else', () => {
    const shift = findShift(photo(70, 9, -6), outline, 30)
    expect(Math.hypot(shift.dx - 9, shift.dy + 6)).toBeLessThan(1.5)
    expect(isBelievable(shift, 8, 2)).toBe(true)
  })

  test('leaves the outline alone if the photo shows nothing', () => {
    const shift = findShift(photo(0, 0, 0), outline, 30)
    const moved = isBelievable(shift, 8, 2) ? Math.hypot(shift.dx, shift.dy) : 0
    expect(moved).toBeLessThan(2)
  })
})

describe('the map', () => {
  test('puts known places in the right spot', () => {
    expect(mapPosition(0, 0)).toEqual([0.5, 0.5])
    const [x, y] = mapPosition(-180, 85.0511)
    expect(x).toBe(0)
    expect(y).toBeCloseTo(0, 5)
  })

  test('zoom and scale are each other’s opposite', () => {
    expect(zoomForScale(48, pixelsPerMetre(48, 17.3))).toBeCloseTo(17.3, 8)
  })

  test('a turned frame needs more tiles than a straight one, and no more than it touches', () => {
    const view: View = { x: 0.3, y: 0.4, zoom: 18, turn: 0 }
    const straight = tilesInView(view, 18, 1000, 500)
    const turned = tilesInView({ ...view, turn: Math.PI / 4 }, 18, 1000, 500)
    expect(straight.length).toBeLessThanOrEqual(5 * 3)
    expect(turned.length).toBeGreaterThan(straight.length)
    expect(turned.length).toBeLessThan(24)
  })
})

describe('where the drawing lies', () => {
  const photo = { left: 0, top: 0, width: 1000, height: 600 }

  test('on the paper: where it was drawn, seen from the middle of the photo', () => {
    // A square of 40 by 40, a quarter of the way along a board of 200, which is shown twice as big.
    const square: [number, number][] = [[29.5, 29.5], [69.5, 29.5], [69.5, 69.5], [29.5, 69.5]] // prettier-ignore
    const paper = { left: 300, top: 100, width: 400, height: 400 }
    const { x, y, scale } = placementOnPaper(square, 200, paper, photo)
    expect(x).toBeCloseTo(300 + 100 - 500)
    expect(y).toBeCloseTo(100 + 100 - 300)
    expect(scale).toBeCloseTo(80)
  })

  test('on the place: upright, because the photo is turned to match it', () => {
    const position = mapPosition(2.4, 6.4)
    const fit = { score: 5, turn: 1.2, scale: 1, dx: 0, dy: 0 }
    const place = { latitude: 6.4, size: 50, fit } as Place
    const view: View = { x: position[0], y: position[1], zoom: 18, turn: 1.2 }
    const placement = placementOnPlace(place, position, view)
    expect(placement.x).toBeCloseTo(0)
    expect(placement.y).toBeCloseTo(0)
    expect(placement.turn).toBeCloseTo(0)
    expect(placement.scale).toBeCloseTo(50 * pixelsPerMetre(6.4, 18))
  })

  test('glides from one to the other', () => {
    const from = { x: 0, y: 10, scale: 100, turn: 0 }
    const to = { x: 50, y: 30, scale: 200, turn: 0.4 }
    expect(between(from, to, 0)).toEqual(from)
    expect(between(from, to, 0.5)).toEqual({ x: 25, y: 20, scale: 150, turn: 0.2 })
    expect(between(from, to, 1)).toEqual(to)
  })
})

describe('the flight', () => {
  const [x, y] = mapPosition(12.49, 41.89)
  const end: View = { x, y, zoom: 18.4, turn: 2 }

  test('starts far out and ends at the place', () => {
    const flight = new Flight(end, 18, false)
    const start = flight.at(0)
    expect(start.view).toEqual({ ...end, zoom: 18.4 - 11, turn: 0 })
    expect(start).toMatchObject({ flying: true, outline: 0, drawing: 1, finished: false })
    expect(flight.at(3200)).toMatchObject({ view: end, flying: false, outline: 1, drawing: 1 })
    expect(flight.at(5000)).toMatchObject({ drawing: 0, finished: true })
  })

  test('is skipped for people who prefer less motion', () => {
    const moment = new Flight(end, 18, true).at(0)
    expect(moment).toMatchObject({ view: end, flying: false, drawing: 0, finished: true })
  })

  // Photos have a monthly limit. If this fails, a change made every search use more of it.
  test('needs few photos', () => {
    expect(new Flight(end, 18, false).tilesNeeded(1280, 720).length).toBeLessThan(75)
    expect(new Flight(end, 18, false).tilesNeeded(375, 640).length).toBeLessThan(40)
  })
})
