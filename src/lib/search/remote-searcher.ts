import type { FoundOutline, NarrowStep, Searcher, SearchRequest } from './funnel.ts'
import type { PackedOutlines } from './outlines.ts'

/** What can be asked of a search thread. It answers every call with one message, in order. */
export type Call =
  | { method: 'load'; share: PackedOutlines }
  | { method: 'begin'; request: SearchRequest; keep: number; always: number }
  | { method: 'narrow'; step: NarrowStep; cutoff: number }
  | { method: 'results' }

/** A searcher that does its work in a thread of its own. */
export class RemoteSearcher implements Searcher {
  /** Settles once the thread has unpacked its share. */
  readonly ready: Promise<unknown>

  private readonly waiting: ((answer: unknown) => void)[] = []

  constructor(
    /** Connected to a thread.worker.ts. */
    private readonly thread: MessagePort,
    share: PackedOutlines,
  ) {
    thread.onmessage = ({ data }) => this.waiting.shift()?.(data)
    this.ready = this.call({ method: 'load', share }, [share.bends.buffer, share.kinds.buffer])
  }

  begin(request: SearchRequest, keep: number, always: number) {
    return this.call<number[]>({ method: 'begin', request, keep, always })
  }

  narrow(step: NarrowStep, cutoff: number) {
    return this.call<number[]>({ method: 'narrow', step, cutoff })
  }

  results() {
    return this.call<FoundOutline[]>({ method: 'results' })
  }

  private call<Answer>(call: Call, handOver: Transferable[] = []): Promise<Answer> {
    this.thread.postMessage(call, handOver)
    return new Promise((resolve) => this.waiting.push(resolve as (answer: unknown) => void))
  }
}
