import type { Point } from '../geometry.ts'
import type { Kind } from '../kinds.ts'
import type { Found } from './place-search.ts'
import type { SearchCall, SearchMessage } from './search.worker.ts'

const MOST_THREADS = 8

/**
 * The page's side of the search. It starts the search worker and its threads, and passes questions on.
 *
 * The page starts the threads too, because not every browser lets one worker start another.
 */
export class SearchClient {
  outlineCount = 0

  private readonly workers: Worker[] = []
  private readonly searchWorker: Worker
  private readonly loaded = Promise.withResolvers<void>()
  private readonly questions = new Map<number, PromiseWithResolvers<Found | null>>()
  private lastId = 0

  private constructor(private readonly onProgress: (percent: number) => void) {
    this.searchWorker = this.watch(
      new Worker(new URL('./search.worker.ts', import.meta.url), { type: 'module' }),
    )
    this.searchWorker.onmessage = ({ data }: MessageEvent<SearchMessage>) => this.receive(data)

    const threads = this.startThreads(Math.min(MOST_THREADS, navigator.hardwareConcurrency || 4))
    this.ask({ type: 'load', threads }, threads)
  }

  /** Starts everything, and settles once the outlines are ready to be searched. */
  static async load(onProgress: (percent: number) => void): Promise<SearchClient> {
    const client = new SearchClient(onProgress)
    await client.loaded.promise
    return client
  }

  /**
   * `askedFor` is the id of a place to put first, whether or not it is among the closest.
   * Settles with null if a newer search took over.
   */
  find(polygon: Point[], kinds: Kind[], askedFor: string | null): Promise<Found | null> {
    const id = ++this.lastId
    const question = Promise.withResolvers<Found | null>()
    this.questions.set(id, question)
    this.ask({ type: 'find', id, polygon, kinds, askedFor })
    return question.promise
  }

  stop() {
    for (const worker of this.workers) worker.terminate()
  }

  private ask(call: SearchCall, handOver: Transferable[] = []) {
    this.searchWorker.postMessage(call, handOver)
  }

  private receive(message: SearchMessage) {
    if (message.type === 'progress') {
      this.onProgress(message.percent)
    } else if (message.type === 'loaded') {
      this.outlineCount = message.outlineCount
      this.loaded.resolve()
    } else if (message.type === 'answer') {
      this.questions.get(message.id)?.resolve(message.found)
      this.questions.delete(message.id)
    } else {
      this.fail(message.reason)
    }
  }

  /** Returns the ports that lead to the threads. */
  private startThreads(count: number): MessagePort[] {
    return Array.from({ length: count }, () => {
      const thread = this.watch(
        new Worker(new URL('./thread.worker.ts', import.meta.url), { type: 'module' }),
      )
      const { port1, port2 } = new MessageChannel()
      thread.postMessage(port1, [port1])
      return port2
    })
  }

  /** Makes sure that a worker that breaks down is noticed. */
  private watch(worker: Worker): Worker {
    worker.onerror = ({ message }) => this.fail(message ?? 'A search worker could not be loaded')
    this.workers.push(worker)
    return worker
  }

  /** Without all of its workers the search can't go on, so whatever still waits for an answer won't get one. */
  private fail(reason: string) {
    this.stop()
    const error = new Error(reason)
    this.loaded.reject(error)
    for (const question of this.questions.values()) question.reject(error)
    this.questions.clear()
  }
}
