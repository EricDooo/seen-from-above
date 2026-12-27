// One search thread. It holds a share of the outlines and does what the search worker asks (see remote-searcher.ts).
import { ShareSearcher } from './funnel.ts'
import { unpackOutlines } from './outlines.ts'
import type { Call } from './remote-searcher.ts'

let searcher: ShareSearcher

/** The page's only message: the port that leads to the search worker. */
onmessage = ({ data: port }: MessageEvent<MessagePort>) => {
  port.onmessage = ({ data: call }: MessageEvent<Call>) => port.postMessage(answer(call))
}

function answer(call: Call) {
  switch (call.method) {
    case 'load':
      searcher = new ShareSearcher(unpackOutlines(call.share))
      return null
    case 'begin':
      return searcher.begin(call.request, call.keep, call.always)
    case 'narrow':
      return searcher.narrow(call.step, call.cutoff)
    case 'results':
      return searcher.results()
  }
}
