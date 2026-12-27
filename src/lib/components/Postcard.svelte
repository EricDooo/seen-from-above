<script lang="ts">
  import '../postcards/designs.css'
  import { designFor, townOf } from '../postcards/designs.ts'
  import type { Place } from '../search/places.ts'
  import PhotoCredit from './PhotoCredit.svelte'
  import Postmark from './Postmark.svelte'
  import SatellitePhoto from './SatellitePhoto.svelte'
  import Stamp from './Stamp.svelte'

  interface Props {
    place: Place | null
    /** The drawing the place was found with: x, y pairs, with an area of 1. */
    drawing: Float32Array
    /** Whether the drawing stays on top of the photo. */
    keepDrawing: boolean
    /** Shown while there is no place. */
    message: { title: string; detail: string }
  }
  let { place, drawing, keepDrawing, message }: Props = $props()

  const design = $derived(designFor(place))
  const town = $derived(place ? townOf(place) : '')
</script>

<article class="postcard" data-design={design.name} aria-label="Postcard">
  <div class="photo">
    <SatellitePhoto {place} {drawing} {keepDrawing} covered={design.covered} />
    <PhotoCredit />
  </div>
  {#if place}
    <div class="greeting" data-design={design.name} style:--letters={Math.max(6, town.length)}>
      <p>{design.greeting}</p>
      <strong>{town}</strong>
    </div>
    <div class="corner">
      <Stamp {drawing} />
      <div class="postmark"><Postmark {place} /></div>
    </div>
  {:else}
    <div class="message" aria-live="polite">
      <strong>{message.title}</strong>
      {message.detail}
    </div>
  {/if}
</article>

<style>
  .postcard {
    position: relative;
    aspect-ratio: 3 / 2;
    background: var(--card);
    border-radius: 2px;
    box-shadow: 0 10px 26px rgb(0 20 24 / 0.45);
    container-type: inline-size;
    rotate: 0.7deg;
  }

  .photo {
    position: absolute;
    inset: var(--edge, 1.6cqw);
    bottom: var(--below, var(--edge, 1.6cqw));
    border-radius: var(--round, 0);
    overflow: hidden;
  }

  .corner {
    --size: min(17cqw, 128px);
    position: absolute;
    top: 4.5cqw;
    right: 4.5cqw;
    width: var(--size);
    pointer-events: none;
  }

  .postmark {
    position: absolute;
    top: 20%;
    right: 32%;
    width: calc(var(--size) * 1.75);
    color: #14202b;
    rotate: -8deg;
    opacity: 0.85;
    filter: drop-shadow(0 0 1px #fff);
  }

  .message {
    position: absolute;
    inset: 0;
    display: grid;
    align-content: center;
    color: #fff;
    text-align: center;
  }

  .message strong {
    font-size: 1.4rem;
  }

  @media (prefers-reduced-motion: no-preference) {
    .greeting,
    .corner {
      animation: arrive 0.35s ease-out;
    }

    @keyframes arrive {
      from {
        opacity: 0;
        translate: 0 0.5rem;
      }
    }
  }
</style>
