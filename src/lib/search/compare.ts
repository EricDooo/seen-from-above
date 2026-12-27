import { edgeDirections } from '../geometry.ts'
import type { Outlines } from './outlines.ts'

/** How an outline has to be turned, resized and moved to lie on top of the drawing. */
export interface Placement {
  /** Radians. */
  turn: number
  scale: number
  dx: number
  dy: number
}

/** A placement and how different the two shapes still are. Lower is closer: 0 would be a perfect copy. */
export interface Fit extends Placement {
  score: number
}

/**
 * Points only pair up cheaply if their edges run the same way. This sets how much a wrong direction costs.
 * It was chosen by comparing results without knowing which setting had made them.
 */
const DIRECTION_WEIGHT = 0.35

/** Compares outlines closely with one drawing. */
export class Comparer {
  private readonly drawing: Edge
  private readonly outline: Edge
  private readonly outlinePoints: Float64Array
  /** For each point, the cost of the cheapest partner found on the other shape. */
  private readonly outlineCosts: Float64Array
  private readonly drawingCosts: Float64Array

  constructor(
    drawing: Float32Array,
    private readonly outlines: Outlines,
  ) {
    const outlineCount = outlines.pointCount * 2
    this.drawing = splitEdge(drawing, newEdge(drawing.length / 2))
    this.outline = newEdge(outlineCount)
    this.outlinePoints = new Float64Array(outlineCount * 2)
    this.outlineCosts = new Float64Array(outlineCount)
    this.drawingCosts = new Float64Array(drawing.length / 2)
  }

  /** One look at the outline, turned but not resized or moved. */
  tryTurn(outline: number, turn: number): Fit {
    return this.tryPlacement(outline, { turn, scale: 1, dx: 0, dy: 0 })
  }

  /** Also tries slightly different turns and sizes, and returns the best. */
  tryNearby(outline: number, { turn }: Placement): Fit {
    let best: Fit | null = null
    for (const extraTurn of [-0.09, 0, 0.09]) {
      for (const scale of [0.92, 1, 1.08]) {
        const fit = this.tryPlacement(outline, { turn: turn + extraTurn, scale, dx: 0, dy: 0 })
        if (!best || fit.score < best.score) best = fit
      }
    }
    return best!
  }

  /** Makes small changes for as long as they help, then smaller ones. */
  fineTune(outline: number, start: Fit): Fit {
    let best = start
    for (const step of [0.05, 0.025, 0.0125, 0.00625]) {
      for (let round = 0; round < 6; round++) {
        const before = best
        for (const change of smallChanges(step)) {
          const fit = this.tryPlacement(outline, {
            turn: best.turn + change.turn,
            scale: best.scale * change.scale,
            dx: best.dx + change.dx,
            dy: best.dy + change.dy,
          })
          if (fit.score < best.score - 1e-4) best = fit
        }
        if (best === before) break
      }
    }
    return best
  }

  private tryPlacement(outline: number, placement: Placement): Fit {
    this.placeOutline(outline, placement)
    this.findPartners()
    const score = 50 * (difference(this.outlineCosts) + difference(this.drawingCosts))
    return { ...placement, score }
  }

  /** Puts the outline on top of the drawing. Points halfway along each edge are added, for a finer comparison. */
  private placeOutline(outline: number, { turn, scale, dx, dy }: Placement) {
    const { points, pointCount, scales } = this.outlines
    const placed = this.outlinePoints
    const start = outline * pointCount * 2
    const cos = Math.cos(turn) * scale * scales[outline]
    const sin = Math.sin(turn) * scale * scales[outline]

    for (let i = 0; i < pointCount; i++) {
      const x = points[start + 2 * i]
      const y = points[start + 2 * i + 1]
      placed[4 * i] = x * cos - y * sin + dx
      placed[4 * i + 1] = x * sin + y * cos + dy
    }
    for (let i = 0; i < pointCount; i++) {
      const next = (i + 1) % pointCount
      placed[4 * i + 2] = (placed[4 * i] + placed[4 * next]) / 2
      placed[4 * i + 3] = (placed[4 * i + 1] + placed[4 * next + 1]) / 2
    }
    splitEdge(placed, this.outline)
  }

  /** Finds the cheapest partner for every point of both shapes. This is where nearly all the time goes. */
  private findPartners() {
    const { x: xs, y: ys, directionX: directionXs, directionY: directionYs } = this.drawing
    const { outline, outlineCosts, drawingCosts } = this
    drawingCosts.fill(Infinity)

    for (let i = 0; i < outlineCosts.length; i++) {
      const x = outline.x[i]
      const y = outline.y[i]
      const directionX = outline.directionX[i] * DIRECTION_WEIGHT
      const directionY = outline.directionY[i] * DIRECTION_WEIGHT
      let cheapest = Infinity
      for (let j = 0; j < drawingCosts.length; j++) {
        const dx = x - xs[j]
        const dy = y - ys[j]
        // 1 minus this product is 0 for edges that run the same way and 2 for opposite ones.
        const sameWay = directionX * directionXs[j] + directionY * directionYs[j]
        const cost = dx * dx + dy * dy + DIRECTION_WEIGHT - sameWay
        if (cost < cheapest) cheapest = cost
        if (cost < drawingCosts[j]) drawingCosts[j] = cost
      }
      outlineCosts[i] = cheapest
    }
  }
}

/** Points and directions in separate lists, which is quicker to loop over than pairs. */
interface Edge {
  x: Float64Array
  y: Float64Array
  directionX: Float64Array
  directionY: Float64Array
  /** Working space, so that no memory has to be asked for in the middle of a search. */
  directions: Float64Array
}

const newEdge = (count: number): Edge => ({
  x: new Float64Array(count),
  y: new Float64Array(count),
  directionX: new Float64Array(count),
  directionY: new Float64Array(count),
  directions: new Float64Array(count * 2),
})

function splitEdge(points: ArrayLike<number>, edge: Edge): Edge {
  const directions = edgeDirections(points, edge.directions)
  for (let i = 0; i < edge.x.length; i++) {
    edge.x[i] = points[2 * i]
    edge.y[i] = points[2 * i + 1]
    edge.directionX[i] = directions[2 * i]
    edge.directionY[i] = directions[2 * i + 1]
  }
  return edge
}

const smallChanges = (step: number): Placement[] => [
  { turn: step, scale: 1, dx: 0, dy: 0 },
  { turn: -step, scale: 1, dx: 0, dy: 0 },
  { turn: 0, scale: 1 + step, dx: 0, dy: 0 },
  { turn: 0, scale: 1 - step, dx: 0, dy: 0 },
  { turn: 0, scale: 1, dx: step, dy: 0 },
  { turn: 0, scale: 1, dx: -step, dy: 0 },
  { turn: 0, scale: 1, dx: 0, dy: step },
  { turn: 0, scale: 1, dx: 0, dy: -step },
]

const worst = new Float64Array(16)

/** The average gap, plus half the average of the worst tenth, so that one part sticking out counts too. */
function difference(costs: Float64Array): number {
  const worstCount = Math.max(1, Math.floor(costs.length / 10))
  worst.fill(0, 0, worstCount)

  let total = 0
  for (let i = 0; i < costs.length; i++) {
    const gap = Math.sqrt(Math.max(0, costs[i]))
    total += gap
    // `worst` is kept in order, smallest first, so most gaps only need this one check.
    if (gap <= worst[0]) continue
    let slot = 0
    while (slot + 1 < worstCount && worst[slot + 1] < gap) {
      worst[slot] = worst[slot + 1]
      slot++
    }
    worst[slot] = gap
  }

  let worstTotal = 0
  for (let i = 0; i < worstCount; i++) worstTotal += worst[i]
  return total / costs.length + worstTotal / worstCount / 2
}
