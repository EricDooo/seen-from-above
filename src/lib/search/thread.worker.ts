// One search thread. It holds a share of the outlines and does what the page asks (see remote-searcher.ts).
import { ShareSearcher } from './funnel.ts'
import { unpackOutlines } from './outlines.ts'
import type { Call } from './remote-searcher.ts'

let searcher: ShareSearcher

onmessage = ({ data: call }: MessageEvent<Call>) => {
  if (call.method === 'load') {
    searcher = new ShareSearcher(unpackOutlines(call.share))
    postMessage(null)
  } else if (call.method === 'begin') {
    postMessage(searcher.begin(call.request, call.keep, call.always))
  } else if (call.method === 'narrow') {
    postMessage(searcher.narrow(call.step, call.cutoff))
  } else {
    postMessage(searcher.results())
  }
}
