import type { Shape } from '../geometry.ts'
import type { Outlines } from './outlines.ts'

/**
 * The quick look at every outline.
 *
 * For each of 36 turns of the drawing there is a table that says how far any spot is from the drawing's edge.
 * An outline that fits has all its points in spots close to that edge, so adding up a few table entries gives
 * a rough score without comparing the outline with the drawing itself.
 */

const TURNS = 36
/** Each table is this many cells across, and covers this far either side of the middle. */
const CELLS = 128
const COVERS = 3.2
const CELL_SIZE = (2 * COVERS) / CELLS
const TABLE_SIZE = CELLS * CELLS

/** Looking at every third point is enough here. */
const POINT_STEP = 3
/** How much it counts against an outline that its edge is longer or shorter than the drawing's. */
const PERIMETER_WEIGHT = 0.1

/** An outline that passed the quick look. */
export interface Hopeful {
  outline: number
  /** How far to turn the outline to match the drawing, in radians. */
  turn: number
  /** Lower is closer. */
  score: number
}

/** Finds the `keep` most promising outlines of the wanted kinds. `always` is kept whatever its score. */
export function quickLook(
  drawing: Shape,
  outlines: Outlines,
  wantedKinds: ReadonlySet<number>,
  keep: number,
  always = -1,
): Hopeful[] {
  const tables = distanceTables(drawing.points)
  const shortlist = new Shortlist(keep)
  const cells = new Int32Array(Math.ceil(outlines.pointCount / POINT_STEP))
  let kept: Hopeful | null = null

  for (let outline = 0; outline < outlines.count; outline++) {
    if (!wantedKinds.has(outlines.kinds[outline])) continue

    const limit = outline === always ? Infinity : shortlist.limit
    const penalty =
      PERIMETER_WEIGHT * Math.abs(Math.log(outlines.perimeters[outline] / drawing.perimeter))
    if (penalty >= limit) continue

    findCells(outlines, outline, cells)
    const best = bestTurn(tables, cells, (limit - penalty) * cells.length)
    if (best.turn < 0) continue

    const hopeful = {
      outline,
      turn: (best.turn * 2 * Math.PI) / TURNS,
      score: best.total / cells.length + penalty,
    }
    if (outline === always) kept = hopeful
    else shortlist.add(hopeful)
  }
  return kept ? [kept, ...shortlist.finish()] : shortlist.finish()
}

/** Keeps the best few of a long stream, and knows what score is needed to still get in. */
class Shortlist {
  limit = Infinity
  private entries: Hopeful[] = []

  constructor(private readonly keep: number) {}

  add(entry: Hopeful) {
    this.entries.push(entry)
    if (this.entries.length >= this.keep * 2) this.trim()
  }

  finish(): Hopeful[] {
    this.trim()
    return this.entries
  }

  private trim() {
    this.entries.sort((a, b) => a.score - b.score || a.outline - b.outline)
    this.entries.length = Math.min(this.entries.length, this.keep)
    if (this.entries.length === this.keep) this.limit = this.entries[this.keep - 1].score
  }
}

/** Which cell of a table each looked-at point falls in. */
function findCells(outlines: Outlines, outline: number, cells: Int32Array) {
  const { points, pointCount, scales } = outlines
  const toCells = scales[outline] / CELL_SIZE
  const start = outline * pointCount * 2
  for (let i = 0; i < cells.length; i++) {
    const at = start + i * POINT_STEP * 2
    const column = (points[at] * toCells + CELLS / 2) | 0
    const row = (points[at + 1] * toCells + CELLS / 2) | 0
    cells[i] = row * CELLS + column
  }
}

/** The turn whose table entries add up to the least, if any total is below `limit`. Otherwise the turn is -1. */
function bestTurn(tables: Float32Array, cells: Int32Array, limit: number) {
  const half = cells.length >> 1
  let lowest = limit
  let turn = -1
  for (let t = 0; t < TURNS; t++) {
    const table = t * TABLE_SIZE
    let total = 0
    for (let i = 0; i < half; i++) total += tables[table + cells[i]]
    if (total >= lowest) continue // already too far off: most turns stop here
    for (let i = half; i < cells.length; i++) total += tables[table + cells[i]]
    if (total < lowest) {
      lowest = total
      turn = t
    }
  }
  return { turn, total: lowest }
}

/** For every turn, how far the middle of each cell is from the drawing's nearest point. */
function distanceTables(drawing: Float32Array): Float32Array {
  const tables = new Float32Array(TURNS * TABLE_SIZE)
  const quarter = TURNS / 4
  for (let turn = 0; turn < quarter; turn++) {
    fillTable(tables.subarray(turn * TABLE_SIZE, (turn + 1) * TABLE_SIZE), drawing, turn)
  }
  // Turning by a quarter only moves the cells of a square table around, so the rest can be copied.
  for (let turn = quarter; turn < TURNS; turn++) {
    copyQuarterTurn(tables, (turn - quarter) * TABLE_SIZE, turn * TABLE_SIZE)
  }
  return tables
}

/** The outline is what gets turned, so the table is for the drawing turned back the other way. */
function fillTable(table: Float32Array, drawing: Float32Array, turn: number) {
  const count = drawing.length / 2
  const angle = (-turn * 2 * Math.PI) / TURNS
  const cos = Math.cos(angle)
  const sin = Math.sin(angle)
  const xs = new Float64Array(count)
  const ys = new Float64Array(count)
  for (let i = 0; i < count; i++) {
    xs[i] = drawing[2 * i] * cos - drawing[2 * i + 1] * sin
    ys[i] = drawing[2 * i] * sin + drawing[2 * i + 1] * cos
  }

  for (let row = 0, cell = 0; row < CELLS; row++) {
    const y = (row + 0.5) * CELL_SIZE - COVERS
    for (let column = 0; column < CELLS; column++, cell++) {
      const x = (column + 0.5) * CELL_SIZE - COVERS
      let nearest = Infinity
      for (let i = 0; i < count; i++) {
        const dx = x - xs[i]
        const dy = y - ys[i]
        const distance = dx * dx + dy * dy
        if (distance < nearest) nearest = distance
      }
      table[cell] = Math.sqrt(nearest)
    }
  }
}

function copyQuarterTurn(tables: Float32Array, from: number, to: number) {
  for (let row = 0; row < CELLS; row++) {
    for (let column = 0; column < CELLS; column++) {
      tables[to + (CELLS - 1 - column) * CELLS + row] = tables[from + row * CELLS + column]
    }
  }
}
