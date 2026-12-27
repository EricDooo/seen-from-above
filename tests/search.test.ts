import { expect, test } from 'bun:test'
import { EXAMPLES, findExample } from '#lib/drawing/examples.ts'
import { maskFromRegion, traceOutline } from '#lib/drawing/mask.ts'
import { normalise, type Point } from '#lib/geometry.ts'
import { ALL_KINDS } from '#lib/kinds.ts'
import { Comparer } from '#lib/search/compare.ts'
import { runFunnel } from '#lib/search/funnel.ts'
import { choosePlaces } from '#lib/search/places.ts'
import { catalogue, numbersOf, outlines, search, shareOut } from './outlines.ts'

const drawings = EXAMPLES.map(({ name, region }) => ({
  name,
  shape: normalise(traceOutline(maskFromRegion(region, 200))!.polygon, 96)!,
}))
const star = drawings[0].shape

test.each([5, 4000, 9000])('a turned, bigger copy of outline %d finds the original', async (i) => {
  const turn = Math.atan2(0.8, 0.6)
  const start = i * outlines.pointCount * 2
  const copy = Array.from({ length: outlines.pointCount }, (_, point): Point => {
    const x = outlines.points[start + 2 * point]
    const y = outlines.points[start + 2 * point + 1]
    return [300 + 3 * (x * 0.6 - y * 0.8), 100 + 3 * (x * 0.8 + y * 0.6)]
  })
  const [closest] = await search(normalise(copy, 96)!)
  expect(closest.outline).toBe(i)
  expect(Math.abs(closest.turn - turn)).toBeLessThan(0.04)
})

test('only searches the chosen kinds', async () => {
  const matches = await search(star, ['church', 'station'])
  const kinds = new Set(matches.map((match) => catalogue.describe(match.outline).kind))
  expect([...kinds].sort()).toEqual(['church', 'station'])
})

test('every kind has places', () => {
  expect(new Set(outlines.kinds).size).toBe(ALL_KINDS.length)
})

test('finds the same places however many threads share the work', async () => {
  const alone = await search(star)
  const threads = 5
  const together = await runFunnel(shareOut(threads), {
    drawing: star,
    kinds: numbersOf(ALL_KINDS),
  })
  const summary = together!.map(({ searcher, outline, score }) => ({
    outline: outline * threads + searcher,
    score,
  }))
  expect(summary).toEqual(alone.map(({ outline, score }) => ({ outline, score })))
})

test('gives up when the answer is no longer wanted', async () => {
  const request = { drawing: star, kinds: numbersOf(['castle']) }
  expect(await runFunnel(shareOut(1), request, null, () => true)).toBeNull()
})

test('always includes the place that was asked for', async () => {
  const unlikely = catalogue.indexOf(findExample('Spiral')!.place!)
  const matches = await search(star, ALL_KINDS, { searcher: 0, outline: unlikely })
  expect(matches.some((match) => match.outline === unlikely)).toBe(true)
})

test('shows the place asked for, the closest, the closest of each other group, then the rest', () => {
  const places = [
    { id: 'a', kind: 'bunker' },
    { id: 'b', kind: 'bunker' },
    { id: 'c', kind: 'castle' },
    { id: 'd', kind: 'church' },
    { id: 'e', kind: 'bunker' },
    { id: 'f', kind: 'station' }, // a building like the church, so it has to wait
  ] as const
  const order = choosePlaces([...places], 'e', 5).map((place) => place.id)
  expect(order).toEqual(['e', 'a', 'c', 'd', 'b'])
  expect(choosePlaces([...places], null, 2)).toHaveLength(2)
})

test('every hand-picked place is in the data', () => {
  const picked = EXAMPLES.flatMap((example) => example.place ?? [])
  expect(picked.filter((id) => catalogue.indexOf(id) < 0)).toEqual([])
})

test('the closest place looks like its own drawing, not more like another one', async () => {
  const comparers = drawings.map(({ shape }) => new Comparer(shape.points, outlines))

  const mistaken: string[] = []
  for (const [i, { name, shape }] of drawings.entries()) {
    const [closest] = await search(shape)
    const scores = comparers.map((comparer) => bestScore(comparer, closest.outline))
    const lowest = Math.min(...scores)
    // Some drawings are alike, so allow a difference that nobody would see.
    if (scores[i] > lowest + 0.5) {
      mistaken.push(`${name}, for ${drawings[scores.indexOf(lowest)].name}`)
    }
  }
  expect(mistaken).toEqual([])
}, 60_000)

/** How close an outline comes to a drawing, whichever way it is turned. */
function bestScore(comparer: Comparer, outline: number): number {
  const turns = Array.from({ length: 36 }, (_, i) => (i * 2 * Math.PI) / 36)
  const mostPromising = turns
    .map((turn) => comparer.tryTurn(outline, turn))
    .sort((a, b) => a.score - b.score)
    .slice(0, 3)
  return Math.min(
    ...mostPromising.map(
      (fit) => comparer.fineTune(outline, comparer.tryNearby(outline, fit)).score,
    ),
  )
}
