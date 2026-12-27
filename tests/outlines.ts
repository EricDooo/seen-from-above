import { gunzipSync } from 'node:zlib'
import { ALL_KINDS, KINDS, type Kind } from '#lib/kinds.ts'
import type { Shape } from '#lib/geometry.ts'
import { runFunnel, ShareSearcher, type Location } from '#lib/search/funnel.ts'
import { dealOutlines, readShapesFile, unpackOutlines } from '#lib/search/outlines.ts'
import { Catalogue, type NamesFile } from '#lib/search/places.ts'

// The real data, and a search over it without threads, shared by the tests.

const unzip = async (name: string) =>
  gunzipSync(await Bun.file(new URL(`../data/${name}`, import.meta.url)).bytes())

const namesFile: NamesFile = JSON.parse((await unzip('names.bin')).toString())
const shapes = new Uint8Array(await unzip('shapes.bin')).buffer
const { places, packed } = readShapesFile(shapes, namesFile.count, namesFile.points)

export const outlines = unpackOutlines(packed)
export const catalogue = new Catalogue(places, packed.kinds, namesFile)

const searcher = new ShareSearcher(outlines)

export const numbersOf = (kinds: readonly Kind[]) =>
  kinds.map((kind) => KINDS.findIndex(({ id }) => id === kind))

/** The matches, closest first. */
export async function search(
  drawing: Shape,
  kinds: readonly Kind[] = ALL_KINDS,
  always: Location | null = null,
) {
  const matches = await runFunnel([searcher], { drawing, kinds: numbersOf(kinds) }, always)
  return matches!
}

/** Searchers that each have a share of the outlines, as in the browser. */
export const shareOut = (threads: number) =>
  Array.from(
    { length: threads },
    (_, thread) => new ShareSearcher(unpackOutlines(dealOutlines(packed, thread, threads))),
  )
