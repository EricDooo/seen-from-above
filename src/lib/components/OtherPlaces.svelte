<script lang="ts">
  import { kindName } from '../kinds.ts'
  import type { Place } from '../search/places.ts'

  interface Props {
    places: Place[]
    current: Place | null
    onpick: (place: Place) => void
  }
  let { places, current, onpick }: Props = $props()

  /** The place's outline, turned the way the drawing is, and a frame that just fits it. */
  function thumbnail({ points, fit }: Place) {
    const cos = Math.cos(fit.turn)
    const sin = Math.sin(fit.turn)
    const corners: string[] = []
    let reach = 0
    for (let i = 0; i < points.length; i += 2) {
      const x = points[i] * cos - points[i + 1] * sin
      const y = points[i] * sin + points[i + 1] * cos
      corners.push(`${x.toFixed(2)},${y.toFixed(2)}`)
      reach = Math.max(reach, Math.abs(x), Math.abs(y))
    }
    reach *= 1.06 // room for the line itself
    return { corners: corners.join(' '), frame: `${-reach} ${-reach} ${2 * reach} ${2 * reach}` }
  }
</script>

<section aria-label="Places shaped like it">
  {#each places as place (place.id)}
    {@const { corners, frame } = thumbnail(place)}
    {@const name = place.name || kindName(place.kind)}
    <button
      title={name}
      aria-label={place.town ? `${name}, ${place.town}` : name}
      aria-current={place.id === current?.id}
      onclick={() => onpick(place)}
    >
      <svg viewBox={frame} aria-hidden="true"><polygon points={corners} /></svg>
      <span>
        {name}
        {#if place.town}<small>{place.town}</small>{/if}
      </span>
    </button>
  {/each}
</section>

<style>
  section {
    padding: 0.75rem 0;
    background: rgb(11 18 32 / 0.55);
    overflow-y: auto;
    scrollbar-color: rgb(255 255 255 / 0.35) transparent;
    scrollbar-width: thin;
  }

  button {
    display: grid;
    grid-template-columns: 3rem minmax(0, 1fr);
    gap: 0.8rem;
    align-items: center;
    width: 100%;
    padding: 0.4rem 0.9rem;
    color: var(--on-photo);
    background: none;
    border-radius: 0;
    font-size: 0.87rem;
    line-height: 1.25;
    text-align: left;
    white-space: normal;
  }

  button:hover:not(:disabled) {
    background: rgb(255 255 255 / 0.14);
  }

  /* Real places are lines, and drawings are solid, here as well as on the photo. */
  svg {
    width: 3rem;
    height: 3rem;
    fill: none;
    stroke: var(--on-photo);
    stroke-width: 1.75;
    stroke-linejoin: round;
  }

  polygon {
    vector-effect: non-scaling-stroke;
  }

  button[aria-current='true'] {
    color: var(--found);
  }

  button[aria-current='true'] svg {
    stroke: var(--found);
    stroke-width: 2.5;
  }

  span {
    display: -webkit-box;
    -webkit-line-clamp: 3;
    line-clamp: 3;
    -webkit-box-orient: vertical;
    overflow: hidden;
    overflow-wrap: anywhere;
  }

  small {
    display: block;
    color: var(--on-photo-soft);
    font-size: 0.8rem;
  }

  /* On a phone: one row of outlines that scrolls sideways. The name of the current one is above it. */
  @media (max-width: 760px) {
    section {
      display: flex;
      padding: 0 0.35rem;
      background: none;
      overflow: auto hidden;
      scrollbar-width: none;
    }

    button {
      display: block;
      flex: none;
      width: auto;
      padding: 0.6rem 0.65rem;
    }

    svg {
      display: block;
    }

    span {
      display: none;
    }
  }
</style>
