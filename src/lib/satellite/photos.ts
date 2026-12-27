import type { TileAddress } from './view.ts'

/**
 * Loads satellite photos from Esri.
 *
 * With a key, photos count towards the free monthly allowance, so nothing here loads a tile that isn't asked for.
 * Without one, Esri's older address is used, for trying things out only.
 */
const KEY: string | undefined = import.meta.env.VITE_ESRI_KEY
const HOST = KEY ? 'ibasemaps-api.arcgis.com/arcgis' : 'server.arcgisonline.com/ArcGIS'
const PHOTOS = `https://${HOST}/rest/services/World_Imagery/MapServer`
const TOKEN = KEY ? `&token=${KEY}` : ''

const MOST_KEPT = 500

export interface Photo {
  image: HTMLImageElement
  loaded: boolean
  /** Settles with whether there is a photo here. */
  arrived: Promise<boolean>
  /** Settles once there is something to show here, even if that is a less sharp photo. */
  covered: Promise<void>
}

/** Esri requires its photo suppliers to be named on the map. The list changes, so ask for the current one. */
export async function photoSuppliers(): Promise<string> {
  const response = await fetch(`${PHOTOS}?f=json${TOKEN}`)
  return (await response.json()).copyrightText
}

export class PhotoStore {
  private readonly photos = new Map<string, Photo>()

  constructor(private readonly onArrive: () => void) {}

  /** The photo for a tile, if it has been asked for before. */
  find(address: TileAddress): Photo | undefined {
    return this.photos.get(key(address))
  }

  /** The photo for a tile, loading it if needed. Undefined beyond the top or bottom of the world. */
  load(address: TileAddress): Photo | undefined {
    const { level, column, row } = address
    if (row < 0 || row >= 2 ** level) return undefined
    const known = this.find(address)
    if (known) return known

    const image = new Image()
    image.crossOrigin = 'anonymous'
    const arrived = new Promise<boolean>((resolve) => {
      image.onload = () => {
        photo.loaded = true
        this.onArrive()
        resolve(true)
      }
      image.onerror = () => resolve(false)
    })
    const covered = arrived.then((exists) => {
      if (!exists && level > 1) return this.loadLessSharp(address)?.covered
    })
    const photo: Photo = { image, loaded: false, arrived, covered }
    image.src = `${PHOTOS}/tile/${level}/${row}/${wrap(column, level)}?blankTile=false${TOKEN}`

    this.photos.set(key(address), photo)
    if (this.photos.size > MOST_KEPT) this.forgetOldest()
    return photo
  }

  /** The same spot, one level further out. */
  private loadLessSharp({ level, column, row }: TileAddress) {
    return this.load({ level: level - 1, column: column >> 1, row: row >> 1 })
  }

  private forgetOldest() {
    const [oldest] = this.photos.keys()
    this.photos.delete(oldest)
  }
}

/** The world repeats sideways. */
const wrap = (column: number, level: number) => {
  const columns = 2 ** level
  return ((column % columns) + columns) % columns
}

const key = ({ level, column, row }: TileAddress) => `${level}/${wrap(column, level)}/${row}`
