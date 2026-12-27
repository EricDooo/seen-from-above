import { areaAndCentre, type Point } from '../geometry.ts'
import type { Place } from '../search/places.ts'
import { onScreen, pixelsPerMetre, type View } from './view.ts'

/** How a drawing lies on the screen. */
export interface ScreenPlacement {
  /** Where its middle is, in pixels from the middle of the photo. */
  x: number
  y: number
  /** How many pixels wide something of size 1 is. The drawing has an area of 1. */
  scale: number
  /** Radians, clockwise. */
  turn: number
}

type Box = Pick<DOMRect, 'left' | 'top' | 'width' | 'height'>

/** Where on the photo a drawing was made. The outline is on a square board of `boardSize`, shown as `paper`. */
export function placementOnPaper(
  outline: Point[],
  boardSize: number,
  paper: Box,
  photo: Box,
): ScreenPlacement {
  const { area, centre } = areaAndCentre(outline)
  const scale = paper.width / boardSize
  return {
    x: paper.left + (centre[0] + 0.5) * scale - (photo.left + photo.width / 2),
    y: paper.top + (centre[1] + 0.5) * scale - (photo.top + photo.height / 2),
    scale: Math.sqrt(area) * scale,
    turn: 0,
  }
}

/** How a drawing lies on top of the place it matches. */
export function placementOnPlace(place: Place, position: Point, view: View): ScreenPlacement {
  // The fit says how the outline lies on the drawing. Here the outline stays put, so do it all backwards.
  const { fit } = place
  const scale = (place.size * pixelsPerMetre(place.latitude, view.zoom)) / fit.scale
  const turn = view.turn - fit.turn
  const [placeX, placeY] = rotate(onScreen(position, view), view.turn)
  const [shiftX, shiftY] = rotate([fit.dx * scale, fit.dy * scale], turn)
  return {
    x: placeX - shiftX,
    y: placeY - shiftY,
    scale,
    turn: Math.atan2(Math.sin(turn), Math.cos(turn)), // the short way round
  }
}

/** Part of the way from one placement to another, from 0 to 1. */
export function between(
  from: ScreenPlacement,
  to: ScreenPlacement,
  progress: number,
): ScreenPlacement {
  const mix = (a: number, b: number) => a + (b - a) * progress
  return {
    x: mix(from.x, to.x),
    y: mix(from.y, to.y),
    scale: mix(from.scale, to.scale),
    turn: mix(from.turn, to.turn),
  }
}

function rotate([x, y]: Point, turn: number): Point {
  const cos = Math.cos(turn)
  const sin = Math.sin(turn)
  return [x * cos - y * sin, x * sin + y * cos]
}
