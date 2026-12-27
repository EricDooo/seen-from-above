<script lang="ts">
  import { onMount, untrack } from 'svelte'
  import { SatelliteMap } from '../satellite/map.ts'
  import type { ScreenPlacement } from '../satellite/placement.ts'
  import type { Place } from '../search/places.ts'

  interface Props {
    place: Place | null
    /** The drawing the place was found with: x, y pairs, with an area of 1. */
    drawing: Float32Array
    /** Where on the tracing paper it was drawn. Null if it wasn't drawn just now. */
    drawnAt: ScreenPlacement | null
    /** Whether the drawing stays on top of the photo. */
    keepDrawing: boolean
    /** Whether the tracing paper lies on it. */
    isCovered: boolean
  }
  let { place, drawing, drawnAt, keepDrawing, isCovered }: Props = $props()

  /** The words over the photo: a list on the right, or on a phone everything at the bottom. */
  const COVERED = { right: 248, bottom: 0 }
  const COVERED_ON_PHONE = { right: 0, bottom: 250 }
  const PHONE_WIDTH = 760

  let canvas: HTMLCanvasElement
  let map = $state.raw<SatelliteMap | null>(null)
  let turn = $state(0)

  onMount(() => {
    const created = new SatelliteMap(canvas, (newTurn) => (turn = newTurn))
    map = created
    return () => created.destroy()
  })
  $effect(() => {
    if (!place) return
    const covered = innerWidth > PHONE_WIDTH ? COVERED : COVERED_ON_PHONE
    const from = untrack(() => drawnAt)
    map?.show(place, drawing, from, covered)
  })
  $effect(() => map?.keepDrawing(keepDrawing))
  $effect(() => map?.hideOutline(isCovered))
</script>

<canvas bind:this={canvas} aria-label="Satellite photo of the matching place"></canvas>
<div class="controls" hidden={isCovered}>
  <svg viewBox="-12 -12 24 24" width="28" role="img" aria-label="North arrow">
    <g transform="rotate({(turn * 180) / Math.PI})">
      <path d="M0-11l5 9h-10z" />
      <text y="9" text-anchor="middle">N</text>
    </g>
  </svg>
  <button aria-label="Zoom in" onclick={() => map?.zoomBy(1)}>+</button>
  <button aria-label="Zoom out" onclick={() => map?.zoomBy(-1)}>&minus;</button>
</div>

<style>
  canvas {
    position: absolute;
    inset: 0;
    display: block;
    width: 100%;
    height: 100%;
    touch-action: none;
    cursor: grab;
  }

  canvas:active {
    cursor: grabbing;
  }

  .controls {
    position: absolute;
    right: calc(var(--list) + 1rem);
    bottom: calc(var(--strip) + 1.25rem);
    z-index: 1;
    display: grid;
    gap: 1px;
    justify-items: center;
  }

  .controls[hidden] {
    display: none;
  }

  svg {
    margin-bottom: 0.6rem;
    fill: var(--on-photo);
    filter: drop-shadow(0 0 3px var(--night));
  }

  text {
    font-size: 10px;
    font-weight: 700;
  }

  button {
    width: 2.75rem;
    padding: 0;
    color: var(--on-photo);
    background: rgb(11 18 32 / 0.8);
    border-radius: 0;
    font-size: 1.35rem;
  }

  button:hover:not(:disabled) {
    background: var(--night);
  }

  @media (max-width: 760px) {
    .controls {
      top: 4rem;
      right: 1rem;
      bottom: auto;
    }
  }
</style>
