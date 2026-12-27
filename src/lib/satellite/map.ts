import { furthestReach, type Point } from '../geometry.ts'
import type { Place } from '../search/places.ts'
import { Flight } from './flight.ts'
import { lineUpWithPhoto } from './line-up.ts'
import { paintDrawing, paintOutline, paintPhotos, startPainting, type Frame } from './paint.ts'
import { PhotoStore } from './photos.ts'
import {
  mapPosition,
  SHARPEST_LEVEL,
  tilesInView,
  worldWidth,
  zoomForScale,
  type View,
} from './view.ts'

const WHOLE_WORLD: View = { x: 0.5, y: 0.4, zoom: 1, turn: 0 }
const CLOSEST_LANDING = 21
const FURTHEST_ZOOM = 2
const CLOSEST_ZOOM = 22

/** How much of the frame a place fills after landing, from the middle to the edge. */
const PLACE_FILLS = 0.36
/** Set off after this long, even if some photos are still on their way. */
const LONGEST_WAIT_MS = 1500

/** How strongly the drawing covers the photo: during the flight, and when it is asked to stay. */
const DRAWING_IN_FLIGHT = 0.6
const DRAWING_KEPT = 0.5

/** What is being shown: a place, where the photo shows it, and the drawing it was found with. */
interface Subject {
  place: Place
  position: Point
  drawing: Float32Array
}

/** A satellite map that flies down to a place, turned to match the drawing, and outlines it. */
export class SatelliteMap {
  private readonly context: CanvasRenderingContext2D
  private readonly photos = new PhotoStore(() => this.requestPaint())
  private readonly resizing = new ResizeObserver(() => this.resize())
  private frame: Frame = { width: 0, height: 0 }
  private sharpness = 1
  private paintRequest = 0

  private view = WHOLE_WORLD
  private subject: Subject | null = null
  private outlineStrength = 0
  private drawingStrength = 0
  private drawingKept = false

  /** The newest flight, until the drawing has faded or the visitor takes over. */
  private flight: Flight | null = null
  /** Waiting for photos, then on the way down, then landed. */
  private stage: 'waiting' | 'flying' | 'landed' = 'landed'

  constructor(
    private readonly canvas: HTMLCanvasElement,
    private readonly onTurn: (turn: number) => void,
  ) {
    this.context = canvas.getContext('2d')!
    this.resize()
    this.resizing.observe(canvas)
    this.listenForDragging()
  }

  destroy() {
    this.flight = null
    this.resizing.disconnect()
    cancelAnimationFrame(this.paintRequest)
  }

  async show(place: Place, drawing: Float32Array) {
    const { width, height } = this.frame
    const position = mapPosition(place.longitude, place.latitude)
    const subject = { place, position, drawing }
    const end = this.landingView(place, position)
    const level = Math.min(SHARPEST_LEVEL, Math.round(end.zoom))
    const flight = new Flight(end, level, matchMedia('(prefers-reduced-motion: reduce)').matches)

    this.subject = subject
    this.flight = flight
    this.stage = 'waiting'
    this.drawingStrength = flight.at(0).drawing

    const photos = flight.tilesNeeded(width, height).map((tile) => this.photos.load(tile)?.covered)
    const linedUp = lineUpWithPhoto(place, position, level, this.photos).then((better) => {
      if (!better || this.subject !== subject) return
      subject.position = better
      flight.end = { ...flight.end, x: better[0], y: better[1] }
      this.requestPaint()
    })
    await Promise.race([Promise.all([...photos, linedUp]), wait(LONGEST_WAIT_MS)])
    if (this.flight === flight) this.fly(flight)
  }

  zoomBy(levels: number) {
    this.landNow()
    const zoom = Math.max(FURTHEST_ZOOM, Math.min(CLOSEST_ZOOM, this.view.zoom + levels))
    this.view = { ...this.view, zoom }
    this.requestPaint()
  }

  /** Whether the drawing stays on top of the photo. */
  keepDrawing(keep: boolean) {
    this.drawingKept = keep
    this.requestPaint()
  }

  /** Straight above the place, close enough to fill the frame, and turned the way the drawing is. */
  private landingView(place: Place, [x, y]: Point): View {
    const { width, height } = this.frame
    const metres = furthestReach(place.points) * place.size
    const pixels = (Math.min(width, height) || 300) * PLACE_FILLS
    const { turn } = place.fit
    return {
      x,
      y,
      zoom: Math.min(CLOSEST_LANDING, zoomForScale(place.latitude, pixels / metres)),
      turn: Math.atan2(Math.sin(turn), Math.cos(turn)), // the short way round
    }
  }

  private fly(flight: Flight) {
    let start: number | null = null
    const nextFrame = (now: number) => {
      if (this.flight !== flight) return
      start ??= now
      const moment = flight.at(Math.max(0, now - start))
      if (this.stage !== 'landed') this.view = moment.view
      this.stage = moment.flying ? 'flying' : 'landed'
      this.outlineStrength = moment.outline
      this.drawingStrength = moment.drawing
      this.paint()
      if (moment.finished) this.flight = null
      else requestAnimationFrame(nextFrame)
    }
    requestAnimationFrame(nextFrame)
  }

  /** Skips the rest of the flight, because the visitor wants to look around. */
  private landNow() {
    if (this.stage === 'landed' || !this.flight) return
    this.view = this.flight.end
    this.flight = null
    this.stage = 'landed'
    this.outlineStrength = 1
    this.drawingStrength = 0
  }

  private listenForDragging() {
    const { canvas } = this
    let last: Point | null = null
    canvas.onpointerdown = (event) => {
      if (event.pointerType !== 'mouse') return // on a phone, dragging scrolls the page
      this.landNow()
      last = [event.clientX, event.clientY]
      canvas.setPointerCapture(event.pointerId)
    }
    canvas.onpointermove = (event) => {
      if (!last) return
      this.moveBy(event.clientX - last[0], event.clientY - last[1])
      last = [event.clientX, event.clientY]
    }
    canvas.onpointerup = canvas.onpointercancel = () => (last = null)
  }

  private moveBy(right: number, down: number) {
    const { x, y, zoom, turn } = this.view
    const world = worldWidth(zoom)
    this.view = {
      ...this.view,
      x: x - (right * Math.cos(turn) + down * Math.sin(turn)) / world,
      y: y - (down * Math.cos(turn) - right * Math.sin(turn)) / world,
    }
    this.requestPaint()
  }

  private resize() {
    this.frame = { width: this.canvas.clientWidth, height: this.canvas.clientHeight }
    this.sharpness = Math.min(devicePixelRatio || 1, 2)
    this.canvas.width = this.frame.width * this.sharpness
    this.canvas.height = this.frame.height * this.sharpness
    this.paint()
  }

  /** Paints before the next frame, however often it is asked for. */
  private requestPaint() {
    this.paintRequest ||= requestAnimationFrame(() => {
      this.paintRequest = 0
      this.paint()
    })
  }

  private paint() {
    const { context, frame, view, subject } = this
    if (!frame.width) return
    if (this.stage === 'landed') this.loadPhotosInView()

    startPainting(context, frame, this.sharpness)
    context.save()
    context.rotate(view.turn)
    paintPhotos(context, frame, view, this.photos, this.stage === 'flying' ? this.flight : null)
    if (subject) {
      paintOutline(context, view, subject.place, subject.position, this.outlineStrength)
    }
    context.restore()

    if (subject) {
      // Until landing, the drawing hangs still where the place is going to be, while the ground comes up to meet it.
      const restingView = this.stage !== 'landed' && this.flight ? this.flight.end : view
      const strength = this.drawingKept ? DRAWING_KEPT : DRAWING_IN_FLIGHT * this.drawingStrength
      context.rotate(restingView.turn)
      paintDrawing(context, restingView, subject.place, subject.position, subject.drawing, strength)
    }
    this.onTurn(view.turn)
  }

  private loadPhotosInView() {
    const { width, height } = this.frame
    const level = Math.max(0, Math.min(SHARPEST_LEVEL, Math.round(this.view.zoom)))
    for (const tile of tilesInView(this.view, level, width, height)) this.photos.load(tile)
  }
}

const wait = (milliseconds: number) => new Promise((resolve) => setTimeout(resolve, milliseconds))
