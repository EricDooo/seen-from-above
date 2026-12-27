/**
 * Reads the outlines in data/shapes.bin (made by tools/build_data.py).
 *
 * The file holds one column after another: first the facts about each place, then the outlines.
 * Outlines are stored as changes of direction, because those compress far better than positions.
 */

/** Facts about every place. Names, towns and Wikipedia pages are positions in the lists of data/names.bin. */
export interface PlaceColumns {
  /** OpenStreetMap number: positive for a way, negative for a relation. */
  osm: Int32Array
  /** Degrees times ten million. */
  longitude: Int32Array
  latitude: Int32Array
  /** The square root of the place's area, in metres. */
  size: Float32Array
  name: Uint32Array
  wikipedia: Uint32Array
  town: Uint16Array
}

/** Outlines as stored in the file. */
export interface PackedOutlines {
  count: number
  /** Points in each outline. */
  pointCount: number
  /** Position in `KINDS`. */
  kinds: Uint8Array
  /** One column per coordinate: every first x, then every second x and so on, then the same for y. */
  bends: Uint8Array
}

/** Outlines ready to be compared. */
export interface Outlines {
  count: number
  pointCount: number
  kinds: Uint8Array
  /** x, y pairs from -127 to 127, one outline after another. */
  points: Int8Array
  /** Multiply an outline's points by this to give it an area of 1. */
  scales: Float32Array
  /** Length of each outline once it has an area of 1. */
  perimeters: Float32Array
}

export function readShapesFile(
  buffer: ArrayBuffer,
  count: number,
  pointCount: number,
): { places: PlaceColumns; packed: PackedOutlines } {
  let offset = 0
  const nextColumn = <T extends { byteLength: number }>(
    Column: new (buffer: ArrayBuffer, offset: number, length: number) => T,
    length = count,
  ): T => {
    const column = new Column(buffer, offset, length)
    offset += column.byteLength
    return column
  }

  // The order here is the order in the file.
  const places: PlaceColumns = {
    osm: nextColumn(Int32Array),
    longitude: nextColumn(Int32Array),
    latitude: nextColumn(Int32Array),
    size: nextColumn(Float32Array),
    name: nextColumn(Uint32Array),
    wikipedia: nextColumn(Uint32Array),
    town: nextColumn(Uint16Array),
  }
  const kinds = nextColumn(Uint8Array)
  const bends = nextColumn(Uint8Array, count * pointCount * 2)
  return { places, packed: { count, pointCount, kinds, bends } }
}

/**
 * One thread's share: every `threads`-th outline, starting at `thread`.
 * Dealing them out like cards keeps the shares equally hard, because similar places sit together in the file.
 */
export function dealOutlines(all: PackedOutlines, thread: number, threads: number): PackedOutlines {
  const count = Math.ceil((all.count - thread) / threads)
  const columns = all.pointCount * 2
  const kinds = new Uint8Array(count)
  const bends = new Uint8Array(count * columns)

  for (let i = 0; i < count; i++) kinds[i] = all.kinds[thread + i * threads]
  for (let column = 0, to = 0; column < columns; column++) {
    const end = (column + 1) * all.count
    for (let from = column * all.count + thread; from < end; from += threads) {
      bends[to++] = all.bends[from]
    }
  }
  return { count, pointCount: all.pointCount, kinds, bends }
}

/** Rebuilds the points from the stored changes of direction. */
export function unpackOutlines({ count, pointCount, kinds, bends }: PackedOutlines): Outlines {
  const points = new Int8Array(count * pointCount * 2)
  const scales = new Float32Array(count)
  const perimeters = new Float32Array(count)

  for (let outline = 0; outline < count; outline++) {
    const start = outline * pointCount * 2
    unpackCoordinate(bends, outline, count, points, start, pointCount)
    unpackCoordinate(bends, outline + count * pointCount, count, points, start + 1, pointCount)

    const { area, perimeter } = measure(points, start, start + pointCount * 2)
    scales[outline] = 1 / Math.sqrt(area)
    perimeters[outline] = perimeter * scales[outline]
  }
  return { count, pointCount, kinds, points, scales, perimeters }
}

/** Adds up the bends to get steps, and the steps to get positions. Every sum wraps round at one byte. */
function unpackCoordinate(
  bends: Uint8Array,
  from: number,
  columnLength: number,
  points: Int8Array,
  to: number,
  pointCount: number,
) {
  let step = 0
  let position = 0
  for (let i = 0; i < pointCount; i++) {
    step += bends[from + i * columnLength]
    position += step
    points[to + 2 * i] = position
  }
}

/** One outline as x, y pairs, with an area of 1. */
export function outlinePoints({ points, pointCount, scales }: Outlines, outline: number): number[] {
  const start = outline * pointCount * 2
  return Array.from(points.subarray(start, start + pointCount * 2), (v) => v * scales[outline])
}

function measure(points: Int8Array, start: number, end: number) {
  let doubledArea = 0
  let perimeter = 0
  let previousX = points[end - 2]
  let previousY = points[end - 1]
  for (let i = start; i < end; i += 2) {
    const x = points[i]
    const y = points[i + 1]
    doubledArea += previousX * y - x * previousY
    perimeter += Math.sqrt((x - previousX) ** 2 + (y - previousY) ** 2)
    previousX = x
    previousY = y
  }
  return { area: Math.abs(doubledArea) / 2 || 1, perimeter }
}
