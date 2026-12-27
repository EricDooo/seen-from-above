import { polygon, type Region } from './drawing/region.ts'
import { normalise, type Point } from './geometry.ts'
import { ALL_KINDS, KINDS, type Kind } from './kinds.ts'

/**
 * A shared link holds the drawing, the kinds of places searched and the place that was found, such as
 * `#shape=Star&in=31&place=way/123`. All of it sits after the #, which browsers never send to the server.
 */
export interface SharedView {
  /** The name of an example, or the outline of a drawing. */
  drawing: string | Point[]
  kinds: Kind[]
  place: string | null
}

const DRAWING_POINTS = 96

export function writeLink({ drawing, kinds, place }: SharedView): string {
  const fields = new URLSearchParams(
    typeof drawing === 'string' ? { shape: drawing } : { drawing: packDrawing(drawing) },
  )
  fields.set('in', String(packKinds(kinds)))
  if (place) fields.set('place', place)
  return `#${fields.toString().replace('%2F', '/')}`
}

/** Reads the part of an address after the #. Null if there is no usable drawing in it. */
export function readLink(
  hash: string,
): { example: string | null; region: Region | null; kinds: Kind[]; place: string | null } | null {
  const fields = new URLSearchParams(hash.replace(/^#/, ''))
  const example = fields.get('shape')
  const region = unpackDrawing(fields.get('drawing') ?? '')
  if (!example && !region) return null

  const place = fields.get('place')
  return {
    example,
    region,
    kinds: unpackKinds(Number(fields.get('in'))),
    place: place && /^(way|relation)\/\d{1,10}$/.test(place) ? place : null,
  }
}

/** One bit for each kind, in the order of `KINDS`. */
const packKinds = (kinds: Kind[]) =>
  KINDS.reduce((bits, kind, i) => bits | (kinds.includes(kind.id) ? 1 << i : 0), 0)

function unpackKinds(bits: number): Kind[] {
  const kinds = ALL_KINDS.filter((_, i) => (bits >> i) & 1)
  return kinds.length ? kinds : [...ALL_KINDS]
}

/** The outline as 96 points, each coordinate one byte, in the alphabet that is safe in an address. */
function packDrawing(outline: Point[]): string {
  const shape = normalise(outline, DRAWING_POINTS)
  if (!shape) return ''
  const reach = Math.max(...shape.points.map(Math.abs))
  const bytes = Array.from(shape.points, (v) => Math.round((v / reach) * 127) + 128)
  return btoa(String.fromCharCode(...bytes))
    .replaceAll('+', '-')
    .replaceAll('/', '_')
}

function unpackDrawing(text: string): Region | null {
  let bytes: string
  try {
    bytes = atob(text.replaceAll('-', '+').replaceAll('_', '/'))
  } catch {
    return null // not something this site wrote
  }
  if (bytes.length !== DRAWING_POINTS * 2) return null

  const onBoard = (i: number) => 200 + (bytes.charCodeAt(i) - 128) * 1.2
  return polygon(
    Array.from({ length: DRAWING_POINTS }, (_, i) => [onBoard(2 * i), onBoard(2 * i + 1)]),
  )
}
