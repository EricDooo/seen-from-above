import namesUrl from '../../../data/names.bin?url'
import shapesUrl from '../../../data/shapes.bin?url'
import { normalise, type Point } from '../geometry.ts'
import { KINDS, type Kind } from '../kinds.ts'
import { runFunnel, type Location } from './funnel.ts'
import { dealOutlines, readShapesFile } from './outlines.ts'
import { Catalogue, choosePlaces, type NamesFile, type Place } from './places.ts'
import { RemoteSearcher } from './remote-searcher.ts'

export interface Found {
  /** What the places were compared with: x, y pairs, with an area of 1. */
  drawing: Float32Array
  /** Best first. */
  places: Place[]
}

const DRAWING_POINTS = 96
const MOST_THREADS = 8
const MOST_PLACES = 13

/**
 * Finds the places that look most like a drawing. The outlines are shared out over a number of threads, which do
 * all the comparing, so the page itself stays free for drawing and flying.
 */
export class PlaceSearch {
  private latestSearch = 0

  private constructor(
    private readonly catalogue: Catalogue,
    private readonly searchers: RemoteSearcher[],
  ) {}

  /** Downloads the outlines and gets the threads ready. */
  static async load(onProgress: (percent: number) => void): Promise<PlaceSearch> {
    const [names, shapes] = await Promise.all([
      download(namesUrl).then(unzip),
      download(shapesUrl, onProgress).then(unzip),
    ])
    const namesFile: NamesFile = JSON.parse(new TextDecoder().decode(names))
    const { places, packed } = readShapesFile(shapes, namesFile.count, namesFile.points)

    const threads = Math.min(MOST_THREADS, navigator.hardwareConcurrency || 4)
    const searchers = Array.from(
      { length: threads },
      (_, thread) => new RemoteSearcher(dealOutlines(packed, thread, threads)),
    )
    await Promise.all(searchers.map((searcher) => searcher.ready))
    return new PlaceSearch(new Catalogue(places, packed.kinds, namesFile), searchers)
  }

  get outlineCount(): number {
    return this.catalogue.count
  }

  /**
   * `askedFor` is the id of a place to put first, whether or not it is among the closest.
   * Returns null if a newer search has started in the meantime.
   */
  async find(polygon: Point[], kinds: Kind[], askedFor: string | null): Promise<Found | null> {
    const search = ++this.latestSearch
    const overtaken = () => this.latestSearch !== search

    const drawing = normalise(polygon, DRAWING_POINTS)
    if (!drawing) return { drawing: new Float32Array(), places: [] }

    const request = {
      drawing,
      kinds: kinds.map((kind) => KINDS.findIndex(({ id }) => id === kind)),
    }
    const matches = await runFunnel(this.searchers, request, this.locate(askedFor), overtaken)
    if (!matches) return null

    const places = matches.map(({ searcher, outline, points, ...fit }) => ({
      ...this.catalogue.describe(outline * this.searchers.length + searcher),
      points,
      fit,
    }))
    return { drawing: drawing.points, places: choosePlaces(places, askedFor, MOST_PLACES) }
  }

  stop() {
    for (const searcher of this.searchers) searcher.stop()
  }

  /** Which searcher has a place, and where. The outlines were dealt out like cards. */
  private locate(id: string | null): Location | null {
    const index = id ? this.catalogue.indexOf(id) : -1
    if (index < 0) return null
    const threads = this.searchers.length
    return { searcher: index % threads, outline: Math.floor(index / threads) }
  }
}

/** Like fetch, but says how far along it is, every five percent. */
async function download(url: string, onProgress?: (percent: number) => void): Promise<Blob> {
  const response = await fetch(url)
  if (!response.ok || !response.body) throw new Error(`${url} answered ${response.status}`)

  const total = Number(response.headers.get('content-length'))
  const reader = response.body.getReader()
  const parts: Uint8Array<ArrayBuffer>[] = []
  let received = 0
  let reported = 0
  while (true) {
    const { done, value } = await reader.read()
    if (done) return new Blob(parts)
    parts.push(value)
    received += value.length
    const percent = total ? Math.min(99, Math.floor((received / total) * 100)) : 0
    if (percent >= reported + 5) {
      reported = percent
      onProgress?.(percent)
    }
  }
}

/** The files are gzipped by hand, since not every server compresses files like these. */
function unzip(blob: Blob): Promise<ArrayBuffer> {
  return new Response(blob.stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()
}
