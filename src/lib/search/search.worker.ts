// Loads the outlines and runs the searches, so that the page itself stays free for drawing and flying.
import type { Point } from '../geometry.ts'
import type { Kind } from '../kinds.ts'
import { PlaceSearch, type Found } from './place-search.ts'

/** The page first sends the ports that lead to the search threads, and after that only searches. */
export type SearchCall =
  | { type: 'load'; threads: MessagePort[] }
  | { type: 'find'; id: number; polygon: Point[]; kinds: Kind[]; askedFor: string | null }

export type SearchMessage =
  | { type: 'progress'; percent: number }
  | { type: 'loaded'; outlineCount: number }
  /** `found` is null if a newer search took over. */
  | { type: 'answer'; id: number; found: Found | null }
  | { type: 'failed'; reason: string }

const tell = (message: SearchMessage) => postMessage(message)

let search: PlaceSearch

onmessage = ({ data }: MessageEvent<SearchCall>) => {
  const work = data.type === 'load' ? load(data.threads) : find(data)
  work.catch((error) => tell({ type: 'failed', reason: String(error) }))
}

async function load(threads: MessagePort[]) {
  search = await PlaceSearch.load(threads, (percent) => tell({ type: 'progress', percent }))
  tell({ type: 'loaded', outlineCount: search.outlineCount })
}

async function find({ id, polygon, kinds, askedFor }: Extract<SearchCall, { type: 'find' }>) {
  tell({ type: 'answer', id, found: await search.find(polygon, kinds, askedFor) })
}
