<script lang="ts">
  import type { Drawing } from '../drawing/drawing.svelte.ts'
  import { BOARD } from '../drawing/region.ts'
  import { followStroke, isClosed, MASK_SIZE } from '../drawing/strokes.ts'
  import type { Point } from '../geometry.ts'
  import { theme } from '../theme.svelte.ts'

  let { drawing }: { drawing: Drawing } = $props()

  const PEN_WIDTH = 7

  let canvas: HTMLCanvasElement
  let width = $state(0)

  const hasLoosePieces = $derived((drawing.outline?.pieces ?? 0) > 1 && !drawing.current)
  const isEmpty = $derived(!drawing.outline && !drawing.current)

  $effect(() => {
    void theme.current // the colour of the drawing depends on it
    if (width) paint(canvas.getContext('2d')!)
  })

  function paint(context: CanvasRenderingContext2D) {
    const sharpness = Math.min(devicePixelRatio || 1, 2)
    canvas.width = canvas.height = Math.round(width * sharpness)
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
    aria-label="Drawing board. Use the example shapes below if you can't draw here."
    {onpointerdown}
    {onpointermove}
    onpointerup={() => drawing.endStroke()}
    onpointercancel={() => drawing.endStroke()}
  ></canvas>
  {#if hasLoosePieces}
    <p>Only the biggest piece is matched. Join the pieces to use them all</p>
  {:else if isEmpty}
    <p>Draw an outline and it fills in</p>
  {/if}
</div>

<style>
  .board {
    --faint-rule: color-mix(in srgb, var(--rule) 45%, transparent);
    position: relative;
    aspect-ratio: 1;
    border-radius: 10px;
    overflow: hidden;
    background-color: var(--sheet);
    background-image:
      linear-gradient(var(--faint-rule) 1px, transparent 1px),
      linear-gradient(90deg, var(--faint-rule) 1px, transparent 1px);
    background-size: 10% 10%;
    box-shadow: inset 0 0 0 1px var(--rule);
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

  p {
    position: absolute;
    inset: auto 0 0.8rem;
    margin: 0;
    text-align: center;
    color: var(--soft);
    pointer-events: none;
  }
</style>
