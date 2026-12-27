import { expect, test } from 'bun:test'
import { maskFromRegion, traceOutline } from '#lib/drawing/mask.ts'
import { oval } from '#lib/drawing/region.ts'
import { ALL_KINDS } from '#lib/kinds.ts'
import { readLink, writeLink } from '#lib/sharing.ts'

test('a link to an example', () => {
  const link = writeLink({ drawing: 'Star', kinds: ['church', 'castle'], place: 'way/123' })
  expect(link).toBe('#shape=Star&only=church,castle&place=way/123')
  expect(readLink(link)).toEqual({
    example: 'Star',
    region: null,
    kinds: ['church', 'castle'],
    place: 'way/123',
  })
})

test('a link to a drawing brings the same drawing back', () => {
  const outline = traceOutline(maskFromRegion(oval(200, 200, 150, 75), 200))!
  const link = writeLink({ drawing: outline.polygon, kinds: [...ALL_KINDS], place: null })
  expect(link).toMatch(/^#drawing=[\w-]{256}$/)

  // It always comes back at the same size, so compare the proportions.
  const again = traceOutline(maskFromRegion(readLink(link)!.region!, 200))!
  const xs = again.polygon.map(([x]) => x)
  const ys = again.polygon.map(([, y]) => y)
  const width = Math.max(...xs) - Math.min(...xs)
  const height = Math.max(...ys) - Math.min(...ys)
  expect(Math.abs(width / height - 2)).toBeLessThan(0.1) // a pixel or two
})

test('links from before buildings were told apart still work', () => {
  expect(readLink('#shape=Star&in=31&place=way/123')!.kinds).toEqual([...ALL_KINDS])
  expect(readLink('#shape=Star&in=24')!.kinds).toEqual(['castle', 'park'])
  const buildings = readLink('#shape=Star&in=1')!.kinds
  expect(buildings).toContain('church')
  expect(buildings).toContain('building')
  expect(buildings).not.toContain('castle')
})

test.each(['', '#', '#in=31', '#drawing=%%%&place=<b>', '#drawing=AAAA', '#place=way/123'])(
  '%p is not a usable link',
  (hash) => {
    expect(readLink(hash)).toBeNull()
  },
)

test('ignores places and kinds that make no sense', () => {
  for (const place of ['node/1', 'way/1/2', 'way/12345678901', '<b>', 'https://example.com']) {
    expect(readLink(`#shape=Star&place=${encodeURIComponent(place)}`)!.place).toBeNull()
  }
  expect(readLink('#shape=Star')!.kinds).toEqual([...ALL_KINDS])
  expect(readLink('#shape=Star&in=0')!.kinds).toEqual([...ALL_KINDS])
  expect(readLink('#shape=Star&in=hello')!.kinds).toEqual([...ALL_KINDS])
  expect(readLink('#shape=Star&only=rocket')!.kinds).toEqual([...ALL_KINDS])
  expect(readLink('#shape=Star&only=rocket,park')!.kinds).toEqual(['park'])
})
