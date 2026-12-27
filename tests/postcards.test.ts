import { expect, test } from 'bun:test'
import { DESIGNS, designFor, townOf } from '#lib/postcards/designs.ts'
import { articleAddress, readArticleName } from '#lib/wikipedia.ts'

test('a place always gets the same design, and every design is used', () => {
  expect(designFor({ id: 'way/520665863' })).toBe(designFor({ id: 'way/520665863' }))
  const used = Array.from({ length: 50 }, (_, i) => designFor({ id: `relation/${i}` }))
  expect(new Set(used).size).toBe(DESIGNS.length)
})

test('every design has its colours and its lettering', async () => {
  const css = await Bun.file(
    new URL('../src/lib/postcards/designs.css', import.meta.url).pathname.replace(/^\/(\w:)/, '$1'),
  ).text()
  for (const { name } of DESIGNS) {
    expect(css).toContain(`\n[data-design='${name}'] {`)
    expect(css).toContain(`\n.greeting[data-design='${name}'] {`)
  }
})

test('a place without a town nearby still gets a postcard', () => {
  expect(townOf({ town: '' })).toBe('the middle of nowhere')
})

test('reads the names of articles', () => {
  expect(readArticleName('fr:Tour Eiffel')).toEqual({ language: 'fr', title: 'Tour Eiffel' })
  expect(readArticleName('de:Burg Eltz#Lage')).toEqual({ language: 'de', title: 'Burg Eltz' })
  for (const name of ['', 'Tour Eiffel', 'https://example.com', 'en:', 'en: #top']) {
    expect(readArticleName(name)).toBeNull()
  }
  expect(articleAddress({ language: 'en', title: 'AC/DC Lane' })).toBe(
    'https://en.wikipedia.org/wiki/AC%2FDC_Lane',
  )
})
