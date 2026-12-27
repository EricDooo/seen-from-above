import { expect, test } from 'bun:test'
import { maskFromRegion, traceOutline } from '#lib/drawing/mask.ts'
import { anyOf, mirrored, oval, polygon, type Region } from '#lib/drawing/region.ts'
import { isClosed } from '#lib/drawing/strokes.ts'

const SIZE = 200
const trace = (region: Region) => traceOutline(maskFromRegion(region, SIZE))
const box = (left: number, top: number, right: number, bottom: number) =>
  polygon([
    [left, top],
    [right, top],
    [right, bottom],
    [left, bottom],
  ])

test('an empty board has no outline', () => {
  expect(trace(() => false)).toBeNull()
})

test('follows the edge of a box', () => {
  const { polygon: edge, area, pieces } = trace(box(100, 100, 300, 200))!
  expect({ area, pieces }).toEqual({ area: 100 * 50, pieces: 1 })
  const xs = edge.map(([x]) => x)
  const ys = edge.map(([, y]) => y)
  expect([Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)]).toEqual([
    50, 50, 149, 99,
  ])
})

test('uses the biggest of several pieces, and says how many there are', () => {
  const { area, pieces } = trace(anyOf(box(50, 50, 150, 350), box(200, 50, 350, 350)))!
  expect({ area, pieces }).toEqual({ area: 75 * 150, pieces: 2 })
})

test('a hole counts as solid', () => {
  const ring: Region = (x, y) => oval(200, 200, 150)(x, y) && !oval(200, 200, 100)(x, y)
  expect(trace(ring)!.area).toBe(trace(oval(200, 200, 150))!.area)
})

test('a single pixel is still an outline', () => {
  expect(trace(box(100, 100, 102, 102))!.polygon).toEqual([[50, 50]])
})

test('mirrored adds the other half', () => {
  const both = mirrored(oval(100, 200, 50))
  expect([both(100, 200), both(300, 200), both(200, 200)]).toEqual([true, true, false])
})

test('a line that ends near its start is closed', () => {
  const square = [0, 100, 200, 300, 390].map((i): [number, number] => {
    if (i < 100) return [i, 0]
    if (i < 200) return [100, i - 100]
    return i < 300 ? [300 - i, 100] : [0, 400 - i]
  })
  expect(isClosed(square)).toBe(true)
  expect(isClosed(square.slice(0, 3))).toBe(false)
  expect(isClosed([[5, 5]])).toBe(false)
})
