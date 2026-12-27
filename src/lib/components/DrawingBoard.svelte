<script lang="ts">
  import type { Drawing } from '../drawing/drawing.svelte.ts'
  import { BOARD } from '../drawing/region.ts'
  import { followStroke, isClosed, MASK_SIZE } from '../drawing/strokes.ts'
  import type { Point } from '../geometry.ts'
  import { theme } from '../theme.svelte.ts'

  let { drawing }: { drawing: Drawing } = $props()

  const PEN_WIDTH = 6

  let canvas: HTMLCanvasElement
  let width = $state(0)

  /** Where the board is on the screen. */
  export const box = () => canvas.getBoundingClientRect()

  $effect(() => {
    void theme.current // the colour of the drawing depends on it
    if (width) paint(canvas.getContext('2d')!)
  })

  function paint(context: CanvasRenderingContext2D) {
    const sharpness = Math.min(devicePixelRatio || 1, 2)
    canvas.width = canvas.height = Math.round(width * sharpness)
    if (drawing.isReadyMade) return // the paper starts out empty, and the first line replaces the ready-made shape
    const scale = canvas.width / BOARD
    context.scale(scale, scale)
    context.lineCap = context.lineJoin = 'round'
    context.lineWidth = PEN_WIDTH
    context.fillStyle = context.strokeStyle = getComputedStyle(canvas).getPropertyValue('--draw')

    // Everything that was drawn stays faintly visible, also the pieces that aren't used.
    context.globalAlpha = 0.3
    for (const stroke of drawing.strokes) {
      followStroke(context, stroke)
      if (isClosed(stroke)) {
        context.closePath()
        context.fill()
      }
      context.stroke()
    }

    context.globalAlpha = 0.9
    if (drawing.outline) paintOutline(context, drawing.outline.polygon)

    context.globalAlpha = 1
    if (drawing.current) {
      followStroke(context, drawing.current)
      context.stroke()
    }
  }

  /** Fills the outline. Each corner is the average of five, which smooths out the jags of the pixels. */
  function paintOutline(context: CanvasRenderingContext2D, polygon: Point[]) {
    const toBoard = BOARD / MASK_SIZE
    context.beginPath()
    for (let i = 0; i < polygon.length; i += 2) {
      let x = 0
      let y = 0
      for (let offset = -2; offset <= 2; offset++) {
        const corner = polygon[(i + offset + polygon.length) % polygon.length]
        x += corner[0] / 5
        y += corner[1] / 5
      }
      context.lineTo((x + 0.5) * toBoard, (y + 0.5) * toBoard)
    }
    context.closePath()
    context.fill()
  }

  /** Where on the board the pointer is, kept just inside the edge. */
  function positionOf(event: PointerEvent): Point {
    const box = canvas.getBoundingClientRect()
    const inside = (v: number) => Math.max(2, Math.min(BOARD - 2, (v / box.width) * BOARD))
    return [inside(event.clientX - box.left), inside(event.clientY - box.top)]
  }

  function onpointerdown(event: PointerEvent) {
    if (event.button !== 0) return
    event.preventDefault()
    canvas.setPointerCapture(event.pointerId)
    drawing.startStroke(positionOf(event))
  }

  function onpointermove(event: PointerEvent) {
    if (!drawing.current) return
    // Fast movements come in bundles. Some browsers leave the bundle empty.
    const bundle = event.getCoalescedEvents?.() ?? []
    drawing.extendStroke((bundle.length ? bundle : [event]).map(positionOf))
  }
</script>

<div class="board" bind:clientWidth={width}>
  <canvas
    bind:this={canvas}
    aria-label="Drawing paper. Use the ready-made shapes below if you can't draw here."
    {onpointerdown}
    {onpointermove}
    onpointerup={() => drawing.endStroke()}
    onpointercancel={() => drawing.endStroke()}
  ></canvas>
</div>

<style>
  /* Marks in the corners, as on the edge of an aerial photo. */
  .board {
    --mark: linear-gradient(var(--soft), var(--soft)) no-repeat;
    position: relative;
    aspect-ratio: 1;
    background:
      var(--mark) 0 0 / 22px 2px,
      var(--mark) 0 0 / 2px 22px,
      var(--mark) 100% 0 / 22px 2px,
      var(--mark) 100% 0 / 2px 22px,
      var(--mark) 0 100% / 22px 2px,
      var(--mark) 0 100% / 2px 22px,
      var(--mark) 100% 100% / 22px 2px,
      var(--mark) 100% 100% / 2px 22px;
  }

  canvas {
    position: absolute;
    inset: 0;
    display: block;
    width: 100%;
    height: 100%;
    touch-action: none;
    cursor: crosshair;
  }
</style>
