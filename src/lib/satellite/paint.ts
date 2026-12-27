import type { Point } from '../geometry.ts'
import type { Place } from '../search/places.ts'
import type { Flight } from './flight.ts'
import type { PhotoStore } from './photos.ts'
import {
  pixelsPerMetre,
  SHARPEST_LEVEL,
  tilesInView,
  tileWidth,
  worldWidth,
  type View,
} from './view.ts'

/** Functions that paint one part of the satellite map. All expect 0, 0 to be the middle of the frame. */
type Context = CanvasRenderingContext2D

export interface Frame {
  width: number
  height: number
}

const DARK = '#0c1f1e'
const OUTLINE = '#fff36b'
const DRAWING = '#ff6b3d'

/** Less sharp levels painted underneath, to fill the gaps while sharper ones load. */
const LEVELS_BELOW = 6

/** Paints the photos. During a flight, each sharper level fades in as it grows to fill the frame. */
export function paintPhotos(
  context: Context,
  frame: Frame,
  view: View,
  photos: PhotoStore,
  flight: Flight | null,
) {
  const sharpest = flight ? Math.ceil(view.zoom + 0.5) : Math.round(view.zoom)
  const top = Math.max(0, Math.min(SHARPEST_LEVEL, sharpest))

  for (let level = Math.max(0, top - LEVELS_BELOW); level <= top; level++) {
    const fadedIn = flight ? (view.zoom - level - flight.lateness(level) + 0.7) / 0.6 : 1
    if (fadedIn <= 0) continue
    context.globalAlpha = Math.min(1, fadedIn)

    const tile = tileWidth(level, view.zoom)
    const middleColumn = view.x * 2 ** level
    const middleRow = view.y * 2 ** level
    for (const address of tilesInView(view, level, frame.width, frame.height)) {
      const photo = photos.find(address)
      if (!photo?.loaded) continue
      const x = (address.column - middleColumn) * tile
      const y = (address.row - middleRow) * tile
      context.drawImage(photo.image, x, y, tile + 0.6, tile + 0.6) // overlap a little, to hide the seams
    }
  }
  context.globalAlpha = 1
}

/** Paints the place's real outline. */
export function paintOutline(
  context: Context,
  view: View,
  place: Place,
  position: Point,
  strength: number,
) {
  if (!strength) return
  const [x, y] = onScreen(position, view)
  const scale = place.size * pixelsPerMetre(place.latitude, view.zoom)

  context.beginPath()
  for (let i = 0; i < place.points.length; i += 2) {
    context.lineTo(x + place.points[i] * scale, y + place.points[i + 1] * scale)
  }
  context.closePath()
  context.lineJoin = 'round'
  context.globalAlpha = strength
  context.lineWidth = 6
  context.strokeStyle = `${DARK}cc`
  context.stroke()
  context.lineWidth = 3
  context.strokeStyle = OUTLINE
  context.stroke()
  context.globalAlpha = 1
}

/** Paints the drawing on top of the place it matches. */
export function paintDrawing(
  context: Context,
  view: View,
  place: Place,
  position: Point,
  drawing: Float32Array,
  strength: number,
) {
  if (!strength) return
  const { turn, scale, dx, dy } = place.fit
  const drawingScale = (place.size * pixelsPerMetre(place.latitude, view.zoom)) / scale

  // The fit says how the outline lies on the drawing. Here the outline stays put, so do it all backwards.
  context.save()
  context.translate(...onScreen(position, view))
  context.rotate(-turn)
  context.scale(drawingScale, drawingScale)
  context.translate(-dx, -dy)
  context.beginPath()
  for (let i = 0; i < drawing.length; i += 2) context.lineTo(drawing[i], drawing[i + 1])
  context.closePath()
  context.globalAlpha = strength
  context.fillStyle = DRAWING
  context.fill()
  context.restore()
}

/** Clears the frame, and moves 0, 0 to its middle. `sharpness` is how many real pixels each pixel has. */
export function startPainting(context: Context, frame: Frame, sharpness: number) {
  context.setTransform(sharpness, 0, 0, sharpness, 0, 0)
  context.fillStyle = DARK
  context.fillRect(0, 0, frame.width, frame.height)
  context.translate(frame.width / 2, frame.height / 2)
  context.imageSmoothingQuality = 'high'
}

const onScreen = ([x, y]: Point, view: View): Point => [
  (x - view.x) * worldWidth(view.zoom),
  (y - view.y) * worldWidth(view.zoom),
]
