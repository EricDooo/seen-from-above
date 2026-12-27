import type { Point } from '../geometry.ts'

/** Satellite photos come as square tiles this many pixels wide. */
export const TILE_SIZE = 256
/** Each level of tiles is twice as sharp as the one before. There are no photos sharper than this one. */
export const SHARPEST_LEVEL = 19

const EARTH_AROUND = 40075016.686 // metres

/** What the satellite map shows. */
export interface View {
  /** The spot in the middle, on a square map of the world that goes from 0 to 1 (Web Mercator). */
  x: number
  y: number
  /** One more makes everything twice as big. */
  zoom: number
  /** Radians, clockwise. */
  turn: number
}

export interface TileAddress {
  level: number
  column: number
  row: number
}

const radians = (degrees: number) => (degrees * Math.PI) / 180

export function mapPosition(longitude: number, latitude: number): Point {
  const s = Math.sin(radians(latitude))
  return [longitude / 360 + 0.5, 0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)]
}

/** How many pixels wide the whole world is. */
export const worldWidth = (zoom: number) => TILE_SIZE * 2 ** zoom

/** How far a spot is from the middle of the frame, in pixels, before the frame is turned. */
export const onScreen = ([x, y]: Point, view: View): Point => [
  (x - view.x) * worldWidth(view.zoom),
  (y - view.y) * worldWidth(view.zoom),
]

export const pixelsPerMetre = (latitude: number, zoom: number) =>
  worldWidth(zoom) / (EARTH_AROUND * Math.cos(radians(latitude)))

export const zoomForScale = (latitude: number, pixelsPerMetre: number) =>
  Math.log2((pixelsPerMetre * EARTH_AROUND * Math.cos(radians(latitude))) / TILE_SIZE)

/** How wide a tile of this level is on screen. */
export const tileWidth = (level: number, zoom: number) => TILE_SIZE * 2 ** (zoom - level)

/** The tiles of one level that touch a frame of this size, which may be turned. */
export function tilesInView(
  view: View,
  level: number,
  frameWidth: number,
  frameHeight: number,
): TileAddress[] {
  const tile = tileWidth(level, view.zoom)
  const halfWidth = frameWidth / 2
  const halfHeight = frameHeight / 2
  const cos = Math.cos(view.turn)
  const sin = Math.sin(view.turn)
  const spread = Math.abs(cos) + Math.abs(sin)

  // First every tile in the box around the turned frame, then only those that really touch it.
  const middleColumn = view.x * 2 ** level
  const middleRow = view.y * 2 ** level
  const columnsAcross = (halfWidth * Math.abs(cos) + halfHeight * Math.abs(sin)) / tile
  const rowsAcross = (halfWidth * Math.abs(sin) + halfHeight * Math.abs(cos)) / tile
  const tileReach = (tile / 2) * spread

  const tiles: TileAddress[] = []
  const lastColumn = middleColumn + columnsAcross
  const lastRow = middleRow + rowsAcross
  for (let column = Math.floor(middleColumn - columnsAcross); column <= lastColumn; column++) {
    for (let row = Math.floor(middleRow - rowsAcross); row <= lastRow; row++) {
      const x = (column + 0.5 - middleColumn) * tile
      const y = (row + 0.5 - middleRow) * tile
      const touchesAcross = Math.abs(x * cos - y * sin) < halfWidth + tileReach
      const touchesDown = Math.abs(x * sin + y * cos) < halfHeight + tileReach
      if (touchesAcross && touchesDown) tiles.push({ level, column, row })
    }
  }
  return tiles
}
