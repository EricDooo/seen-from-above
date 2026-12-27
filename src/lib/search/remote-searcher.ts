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

  private readonly worker = new Worker(new URL('./thread.worker.ts', import.meta.url), {
    type: 'module',
  })
  private readonly waiting: { resolve(answer: unknown): void; reject(reason: Error): void }[] = []

  constructor(share: PackedOutlines) {
    this.worker.onmessage = ({ data }) => this.waiting.shift()?.resolve(data)
    this.worker.onerror = ({ message }) => {
      const reason = new Error(`A search thread stopped: ${message ?? 'it could not be loaded'}`)
      for (const { reject } of this.waiting.splice(0)) reject(reason)
    }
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

  stop() {
    this.worker.terminate()
  }

  private call<Answer>(call: Call, handOver: Transferable[] = []): Promise<Answer> {
    this.worker.postMessage(call, handOver)
    return new Promise<unknown>((resolve, reject) =>
      this.waiting.push({ resolve, reject }),
    ) as Promise<Answer>
  }
}
