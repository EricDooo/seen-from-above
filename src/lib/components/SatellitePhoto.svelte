<script lang="ts">
  import { onMount } from 'svelte'
  import { SatelliteMap } from '../satellite/map.ts'
  import type { Place } from '../search/places.ts'

  interface Props {
    place: Place | null
    /** The drawing the place was found with: x, y pairs, with an area of 1. */
    drawing: Float32Array
    /** Whether the drawing stays on top of the photo. */
    keepDrawing: boolean
    /** The share of the height that a greeting lies over, from the bottom up. */
    covered: number
  }
  let { place, drawing, keepDrawing, covered }: Props = $props()

  let canvas: HTMLCanvasElement
  let map = $state.raw<SatelliteMap | null>(null)
  let turn = $state(0)

  onMount(() => {
    const created = new SatelliteMap(canvas, (newTurn) => (turn = newTurn))
    map = created
    return () => created.destroy()
  })
  $effect(() => {
    if (place) map?.show(place, drawing, covered)
  })
  $effect(() => map?.keepDrawing(keepDrawing))
</script>

<canvas bind:this={canvas} aria-label="Satellite photo of the matching place"></canvas>
<div class="controls">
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

  /* Only there when you point at the photo. On a phone, two fingers do the same. */
  .controls {
    position: absolute;
    top: 0.75rem;
    left: 0.75rem;
    display: grid;
    gap: 1px;
    justify-items: center;
    opacity: 0;
    transition: opacity 0.15s;
  }

  canvas:hover + .controls,
  .controls:hover,
  .controls:focus-within {
    opacity: 1;
  }

  svg {
    order: 1;
    margin-top: 0.5rem;
    fill: #fff;
    filter: drop-shadow(0 0 3px #000);
  }

  text {
    font-size: 10px;
    font-weight: 700;
  }

  button {
    width: 2.25rem;
    min-height: 2.25rem;
    padding: 0;
    color: #fff;
    background: rgb(10 25 30 / 0.75);
    border-radius: 0;
    font-size: 1.3rem;
  }

  button:hover:not(:disabled) {
    background: rgb(10 25 30);
  }

  @media (hover: none) {
    .controls {
      display: none;
    }
  }

  /* Swiping up or down over the photo moves the page there. */
  @media (max-width: 860px) {
    canvas {
      touch-action: pan-y;
    }
  }
</style>
