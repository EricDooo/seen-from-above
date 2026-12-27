import type { Shape } from '../geometry.ts'
import { Comparer, type Fit } from './compare.ts'
import { outlinePoints, type Outlines } from './outlines.ts'
import { quickLook } from './quick-look.ts'

/**
 * The search is a funnel: a quick look at every outline, then closer and closer looks at fewer of them.
 *
 * Several threads each work on their own share of the outlines. After every step they report their scores,
 * and only outlines good enough to be among the best overall go on to the next. So the result is the same
 * however many threads there are.
 */

/** How many outlines go on after each step. */
const KEEP = { quickLook: 1500, oneTurn: 700, nearby: 80 }

export type NarrowStep = 'oneTurn' | 'nearby' | 'fineTune'

export interface SearchRequest {
  drawing: Shape
  /** Positions in `KINDS`. */
  kinds: number[]
}

/** What one thread does. The page's threads and the tests both use it. */
export interface Searcher {
  /** Takes the quick look. `always` is an outline to keep whatever its score, or -1. */
  begin(request: SearchRequest, keep: number, always: number): Promise<number[]> | number[]
  /** Drops outlines that score worse than `cutoff`, then looks more closely at the rest. */
  narrow(step: NarrowStep, cutoff: number): Promise<number[]> | number[]
  results(): Promise<FoundOutline[]> | FoundOutline[]
}

/** A close match: which outline (within the thread's share), and how it fits. */
export interface Match extends Fit {
  outline: number
}

export interface FoundOutline extends Match {
  /** x, y pairs, with an area of 1. */
  points: number[]
}

/** Searches one share of the outlines. */
export class ShareSearcher implements Searcher {
  private matches: Match[] = []
  private comparer: Comparer | null = null
  private always = -1

  constructor(private readonly outlines: Outlines) {}

  begin({ drawing, kinds }: SearchRequest, keep: number, always: number): number[] {
    this.always = always
    this.comparer = new Comparer(drawing.points, this.outlines)
    this.matches = quickLook(drawing, this.outlines, new Set(kinds), keep, always).map(
      (hopeful) => ({ ...hopeful, scale: 1, dx: 0, dy: 0 }),
    )
    return this.scores()
  }

  narrow(step: NarrowStep, cutoff: number): number[] {
    const comparer = this.comparer!
    const lookCloser = {
      oneTurn: (match: Match) => comparer.tryTurn(match.outline, match.turn),
      nearby: (match: Match) => comparer.tryNearby(match.outline, match),
      fineTune: (match: Match) => comparer.fineTune(match.outline, match),
    }[step]

    this.matches = this.matches
      .filter((match) => match.score <= cutoff || match.outline === this.always)
      .map((match) => ({ outline: match.outline, ...lookCloser(match) }))
    return this.scores()
  }

  results(): FoundOutline[] {
    return this.matches.map((match) => ({
      ...match,
      points: outlinePoints(this.outlines, match.outline),
    }))
  }

  private scores(): number[] {
    return this.matches.map((match) => match.score)
  }
}

/** Where to find an outline: which searcher has it, and its number there. */
export interface Location {
  searcher: number
  outline: number
}

/**
 * Runs a search over all searchers. The matches come back closest first.
 * Returns null as soon as `cancelled` says the answer is no longer wanted.
 */
export async function runFunnel(
  searchers: Searcher[],
  request: SearchRequest,
  always: Location | null = null,
  cancelled: () => boolean = () => false,
): Promise<(FoundOutline & Location)[] | null> {
  // Shares are dealt evenly, so none can hold anywhere near twice its part of the best outlines.
  const keepEach = Math.min(KEEP.quickLook, Math.ceil((2 * KEEP.quickLook) / searchers.length))

  let scores = await Promise.all(
    searchers.map((searcher, i) =>
      searcher.begin(request, keepEach, always?.searcher === i ? always.outline : -1),
    ),
  )
  const steps = [
    { step: 'oneTurn', keep: KEEP.quickLook },
    { step: 'nearby', keep: KEEP.oneTurn },
    { step: 'fineTune', keep: KEEP.nearby },
  ] as const
  for (const { step, keep } of steps) {
    if (cancelled()) return null
    const cutoff = nthLowest(scores.flat(), keep)
    scores = await Promise.all(searchers.map((searcher) => searcher.narrow(step, cutoff)))
  }

  if (cancelled()) return null
  const results = await Promise.all(searchers.map((searcher) => searcher.results()))
  return results
    .flatMap((matches, searcher) => matches.map((match) => ({ ...match, searcher })))
    .sort(
      // Equally close ones go in the order of the file, again so that the number of threads makes no difference.
      (a, b) => a.score - b.score || a.outline - b.outline || a.searcher - b.searcher,
    )
}

function nthLowest(scores: number[], n: number): number {
  return scores.length <= n ? Infinity : scores.sort((a, b) => a - b)[n - 1]
}
