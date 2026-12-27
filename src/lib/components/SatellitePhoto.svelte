<script lang="ts">
  import { onMount } from 'svelte'
  import { SatelliteMap } from '../satellite/map.ts'
  import type { Place } from '../search/places.ts'
  import PhotoCredit from './PhotoCredit.svelte'

  interface Props {
    place: Place | null
    /** The drawing the place was found with: x, y pairs, with an area of 1. */
    drawing: Float32Array
    /** Whether the drawing stays on top of the photo. */
    keepDrawing: boolean
  }
  let { place, drawing, keepDrawing }: Props = $props()

  let canvas: HTMLCanvasElement
  let map = $state.raw<SatelliteMap | null>(null)
  let turn = $state(0)

  onMount(() => {
    const created = new SatelliteMap(canvas, (newTurn) => (turn = newTurn))
    map = created
    return () => created.destroy()
  })
  $effect(() => {
    if (place) map?.show(place, drawing)
  })
  $effect(() => map?.keepDrawing(keepDrawing))
</script>

<div class="photo">
  <canvas bind:this={canvas} aria-label="Satellite picture of the matching place"></canvas>
  <div class="zoom">
    <button aria-label="Zoom in" onclick={() => map?.zoomBy(1)}>+</button>
    <button aria-label="Zoom out" onclick={() => map?.zoomBy(-1)}>&minus;</button>
  </div>
  <span class="north" aria-hidden="true">
    <svg viewBox="0 0 24 24" width="20" height="20" style:transform="rotate({turn}rad)">
      <path d="M12 2l6 18-6-4-6 4z" fill="currentColor" />
    </svg>
    N
  </span>
  <PhotoCredit />
</div>

<style>
  .photo {
    position: relative;
    height: clamp(24rem, 100vh - 13.5rem, 54rem);
    border-radius: 10px;
    overflow: hidden;
    background: #0c1f1e;
  }

  canvas {
    position: absolute;
    inset: 0;
    display: block;
    width: 100%;
    height: 100%;
    cursor: grab;
  }

  .zoom {
    position: absolute;
    right: 0.6rem;
    top: 0.6rem;
    display: grid;
    gap: 0.3rem;
  }

  .zoom button {
    width: 2.5rem;
    min-height: 2.5rem;
    padding: 0;
    font-size: 1.25rem;
    color: #fff;
    background: #0c1f1ecc;
    border-color: #ffffff55;
  }

  .north {
    position: absolute;
    left: 0.7rem;
    top: 0.6rem;
    display: grid;
    justify-items: center;
    color: #fff;
    font-size: 0.75rem;
    line-height: 1.1;
    filter: drop-shadow(0 1px 2px #000);
  }

  @media (max-width: 760px) {
    .photo {
      height: min(120vw, 100vh - 12rem);
    }
  }
</style>
