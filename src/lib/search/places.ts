import { groupOf, KINDS, type Kind } from '../kinds.ts'
import type { Fit } from './compare.ts'
import type { PackedOutlines, PlaceColumns } from './outlines.ts'

/** A real place that looks like the drawing, with everything the page shows about it. */
export interface Place {
  /** Its OpenStreetMap address, such as `way/123`. */
  id: string
  kind: Kind
  /** Empty if it has none. */
  name: string
  /** The nearest town, or empty. */
  town: string
  /** Its Wikipedia page, such as `fr:Tour Eiffel`, or empty. */
  wikipedia: string
  longitude: number
  latitude: number
  /** The square root of its area, in metres. */
  size: number
  /** Its outline as x, y pairs, with an area of 1. */
  points: number[]
  /** How its outline lies on top of the drawing. */
  fit: Fit
}

/** The contents of data/names.bin. */
export interface NamesFile {
  count: number
  points: number
  places: string[]
  names: string[]
  wikis: string[]
}

export type PlaceDetails = Omit<Place, 'points' | 'fit'>

/** Looks up places by their position in the data file. */
export class Catalogue {
  constructor(
    private readonly columns: PlaceColumns,
    private readonly kinds: PackedOutlines['kinds'],
    private readonly names: NamesFile,
  ) {}

  /** The position of `way/123`, or -1 if it isn't in the data. */
  indexOf(id: string): number {
    const [type, number] = id.split('/')
    return this.columns.osm.indexOf(type === 'way' ? Number(number) : -Number(number))
  }

  describe(index: number): PlaceDetails {
    const { columns, names } = this
    return {
      id: placeId(columns.osm[index]),
      kind: KINDS[this.kinds[index]].id,
      name: names.names[columns.name[index]],
      town: names.places[columns.town[index]],
      wikipedia: names.wikis[columns.wikipedia[index]],
      longitude: columns.longitude[index] / 1e7,
      latitude: columns.latitude[index] / 1e7,
      size: columns.size[index],
    }
  }
}

const placeId = (osm: number) => (osm < 0 ? `relation/${-osm}` : `way/${osm}`)

/** Which matches to show: the one asked for, the closest, the closest of each other group, then the next closest. */
export function choosePlaces<T extends { kind: Kind; id: string }>(
  closestFirst: T[],
  askedFor: string | null,
  most: number,
): T[] {
  const asked = closestFirst.filter((place) => place.id === askedFor)
  const closestOfEachGroup = new Map<string, T>()
  for (const place of closestFirst) {
    const group = groupOf(place.kind)
    if (!closestOfEachGroup.has(group)) closestOfEachGroup.set(group, place)
  }
  const inOrder = [...asked, ...closestOfEachGroup.values(), ...closestFirst]
  return [...new Set(inOrder)].slice(0, most)
}
