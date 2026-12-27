import { tilesInView, type TileAddress, type View } from './view.ts'

const FLY_MS = 3200
/** How long the drawing hangs over the photo after landing, and how long it then takes to fade. */
const LINGER_MS = 200
const FADE_MS = 900

/** How many levels further out the flight starts. */
const LEVELS_DOWN = 11
const LOWEST_START = 3

/** Photos have a monthly limit, so the way down only uses every other level... */
const LEVEL_STEP = 2
/** ...and those come in a little late, already enlarged. They are only seen in passing, and it saves a third. */
const LATE_BY = 0.8

/** What a moment of the flight looks like. */
export interface Moment {
  view: View
  flying: boolean
  /** How strongly the real outline shows, from 0 to 1. */
  outline: number
  /** How strongly the drawing shows, from 0 to 1. */
  drawing: number
  finished: boolean
}

/** The way down to a place. */
export class Flight {
  private readonly startZoom: number

  constructor(
    /** Can still shift a little while flying, when the outline is lined up with the photo. */
    public end: View,
    /** The sharpest level of tiles to load. */
    private readonly level: number,
    /** For people who prefer less motion: go straight there. */
    private readonly skip: boolean,
  ) {
    this.startZoom = Math.max(LOWEST_START, end.zoom - LEVELS_DOWN)
  }

  at(milliseconds: number): Moment {
    const progress = this.skip ? 1 : Math.min(1, milliseconds / FLY_MS)
    const sinceLanding = this.skip ? Infinity : milliseconds - FLY_MS
    const faded = Math.min(1, Math.max(0, sinceLanding - LINGER_MS) / FADE_MS)
    return {
      view: this.viewAt(progress),
      flying: progress < 1,
      outline: Math.max(0, progress * 5 - 4), // appears during the last fifth
      drawing: 1 - faded,
      finished: faded === 1,
    }
  }

  /** How much later than usual a level comes into view. */
  lateness(level: number): number {
    return level < this.level && level > this.startZoom ? LATE_BY : 0
  }

  /** Everything that has to be loaded: of each level, just what the frame shows once that level is in view. */
  tilesNeeded(frameWidth: number, frameHeight: number): TileAddress[] {
    if (this.skip) return tilesInView(this.end, this.level, frameWidth, frameHeight)

    const views = Array.from({ length: 81 }, (_, i) => this.viewAt(i / 80))
    const tiles: TileAddress[] = []
    for (let level = this.level; level >= 0; level -= LEVEL_STEP) {
      const inViewFrom = level + this.lateness(level)
      const view = views.find((view) => view.zoom >= inViewFrom) ?? this.end
      tiles.push(...tilesInView(view, level, frameWidth, frameHeight))
      if (level <= this.startZoom) break
    }
    return tiles
  }

  /** Zooms in all the way down, and turns during the second part. */
  private viewAt(progress: number): View {
    return {
      ...this.end,
      zoom: this.startZoom + (this.end.zoom - this.startZoom) * ease(progress),
      turn: this.end.turn * ease(Math.max(0, progress * 1.6 - 0.6)),
    }
  }
}

/** Starts and ends slowly. */
const ease = (t: number) => (t < 0.5 ? 4 * t ** 3 : 1 - (2 - 2 * t) ** 3 / 2)
