import { furthestReach, type Point } from '../geometry.ts'
import type { Place } from '../search/places.ts'
import { findShift, isBelievable } from './align.ts'
import type { PhotoStore } from './photos.ts'
import { pixelsPerMetre, tileWidth, worldWidth, zoomForScale, type TileAddress } from './view.ts'

/** The furthest apart the map and the photo are ever expected to be, in metres. */
const FURTHEST_SHIFT = 15
/** Photos further out than this level don't show enough. */
const COARSEST_LEVEL = 13
/** The picture to compare with is at most about this many pixels from middle to edge. */
const PICTURE_REACH = 130

/**
 * Finds where the photo really shows a place, starting from where the map says it is.
 * Returns null if the photo isn't clear enough to be sure.
 */
export async function lineUpWithPhoto(
  place: Place,
  position: Point,
  sharpestLevel: number,
  photos: PhotoStore,
): Promise<Point | null> {
  const reach = furthestReach(place.points) * place.size
  const sharpestUseful = Math.floor(
    zoomForScale(place.latitude, PICTURE_REACH / (reach + FURTHEST_SHIFT)),
  )

  for (let level = sharpestLevel; level > COARSEST_LEVEL; level--) {
    const zoom = Math.min(level, sharpestUseful)
    const scale = pixelsPerMetre(place.latitude, zoom)
    const half = Math.ceil((reach + FURTHEST_SHIFT + 3) * scale)
    const picture = await photoAround(position, half, level, zoom, photos)
    if (!picture) continue // no photo this close up: try further out

    const outline = place.points.map((v) => half + v * place.size * scale)
    const shift = findShift(picture, outline, FURTHEST_SHIFT * scale)
    if (!isBelievable(shift, place.size, scale)) return null

    const world = worldWidth(zoom)
    return [position[0] + shift.dx / world, position[1] + shift.dy / world]
  }
  return null
}

/** The photo around a spot, `half` pixels each way. Null if any part of it is missing. */
async function photoAround(
  [x, y]: Point,
  half: number,
  level: number,
  zoom: number,
  photos: PhotoStore,
): Promise<ImageData | null> {
  const tile = tileWidth(level, zoom)
  const left = x * worldWidth(zoom) - half
  const top = y * worldWidth(zoom) - half

  const needed: TileAddress[] = []
  for (let column = Math.floor(left / tile); column * tile < left + 2 * half; column++) {
    for (let row = Math.floor(top / tile); row * tile < top + 2 * half; row++) {
      needed.push({ level, column, row })
    }
  }
  const loaded = needed.map((address) => photos.load(address))
  const arrived = await Promise.all(loaded.map((photo) => photo?.arrived))
  if (!arrived.every(Boolean)) return null

  const context = new OffscreenCanvas(2 * half, 2 * half).getContext('2d', {
    willReadFrequently: true,
  })!
  context.imageSmoothingQuality = 'high'
  needed.forEach(({ column, row }, i) => {
    context.drawImage(loaded[i]!.image, column * tile - left, row * tile - top, tile, tile)
  })
  return context.getImageData(0, 0, 2 * half, 2 * half)
}
