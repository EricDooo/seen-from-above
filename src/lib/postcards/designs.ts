import type { Place } from '../search/places.ts'

/**
 * A look for a postcard. To add one, add a line here and its colours and lettering to designs.css.
 */
export interface Design {
  /** The same name as in designs.css. */
  name: string
  /** The words before the name of the town. */
  greeting: string
  /** The share of the photo's height that the greeting lies over, from 0 to 1. The place lands above it. */
  covered: number
}

export const DESIGNS: readonly Design[] = [
  { name: 'western', greeting: 'Howdy from', covered: 0 },
  { name: 'airmail', greeting: 'Arrived safely in', covered: 0.3 },
  { name: 'seventies', greeting: 'Hello sunshine! Love from', covered: 0 },
  { name: 'deco', greeting: 'A weekend in', covered: 0.34 },
  { name: 'snapshot', greeting: 'Wish you were here!', covered: 0 },
  { name: 'poster', greeting: 'Come and see', covered: 0 },
  { name: 'neon', greeting: 'Good night from', covered: 0.27 },
  { name: 'classic', greeting: 'Greetings from', covered: 0.27 },
]

const CLASSIC = DESIGNS[DESIGNS.length - 1]

/**
 * Every place has its own design and always keeps it, so a shared link shows the same postcard.
 * Without a place it is the classic one.
 */
export function designFor(place: Pick<Place, 'id'> | null): Design {
  if (!place) return CLASSIC
  const number = Number(place.id.split('/')[1])
  return DESIGNS[number % DESIGNS.length]
}

/** The name on the postcard. */
export const townOf = ({ town }: Pick<Place, 'town'>): string => town || 'the middle of nowhere'
