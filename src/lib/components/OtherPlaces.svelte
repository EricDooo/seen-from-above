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
    return { corners: corners.join(' '), frame: `${-reach} ${-reach} ${2 * reach} ${2 * reach}` }
  }
</script>

<div class="places">
  {#each places as place (place.id)}
    {@const { corners, frame } = thumbnail(place)}
    <button
      style:--colour="var(--{place.kind})"
      aria-current={place.id === current?.id}
      onclick={() => onpick(place)}
    >
      <svg viewBox={frame} aria-hidden="true"><polygon points={corners} /></svg>
      <span>{place.name || kindName(place.kind)}</span>
      <small>{place.town}</small>
    </button>
  {/each}
</div>

<style>
  .places {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(6.6rem, 1fr));
    gap: 0.5rem;
  }

  button {
    display: flex;
    flex-direction: column;
    align-items: center;
    min-width: 0;
    padding: 0.45rem 0.3rem;
    font-size: 0.82rem;
    line-height: 1.2;
    white-space: normal;
    text-align: center;
  }

  button[aria-current='true'] {
    border-color: var(--ink);
    box-shadow: inset 0 0 0 1px var(--ink);
  }

  svg {
    width: 4.2rem;
    height: 4.2rem;
    fill: var(--colour);
  }

  span {
    display: -webkit-box;
    -webkit-line-clamp: 2;
    line-clamp: 2;
    -webkit-box-orient: vertical;
    overflow: hidden;
    overflow-wrap: anywhere;
  }

  small {
    color: var(--soft);
    font-size: 0.78rem;
  }

  /* On a phone: one row that scrolls sideways. */
  @media (max-width: 760px) {
    .places {
      grid-template-columns: none;
      grid-auto-flow: column;
      grid-auto-columns: 7rem;
      overflow-x: auto;
      padding: 3px;
      margin: -3px;
      scrollbar-width: thin;
    }
  }
</style>
