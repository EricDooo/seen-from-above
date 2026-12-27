<script lang="ts">
  import { kindName } from '../kinds.ts'
  import type { Place } from '../search/places.ts'
  import CopyLinkButton from './CopyLinkButton.svelte'

  interface Props {
    place: Place
    /** The address of this result. */
    link: string
    isReading: boolean
    keepDrawing: boolean
  }
  let { place, link, isReading = $bindable(), keepDrawing = $bindable() }: Props = $props()

  /** "Golf bunker near Vail" */
  const description = $derived(kindName(place.kind) + (place.town ? ` near ${place.town}` : ''))

  const likeness = $derived.by(() => {
    if (place.fit.score < 14) return 'Very close match'
    if (place.fit.score < 22) return 'Good likeness'
    return 'A bit of a stretch'
  })
</script>

<div class="details">
  <div class="words" aria-live="polite">
    <h2>{place.name || description}</h2>
    <p>{place.name ? `${description}. ` : ''}{likeness}.</p>
  </div>
  <div class="buttons">
    {#if place.wikipedia}
      <button class="read" aria-expanded={isReading} onclick={() => (isReading = !isReading)}>
        Read about it
      </button>
    {/if}
    <a
      class="button"
      href="https://www.openstreetmap.org/{place.id}"
      target="_blank"
      rel="noopener"
    >
      Map
    </a>
    <CopyLinkButton {link} />
    <button aria-pressed={keepDrawing} onclick={() => (keepDrawing = !keepDrawing)}>
      {keepDrawing ? 'Hide my drawing' : 'Show my drawing'}
    </button>
  </div>
</div>

<style>
  .details {
    display: flex;
    flex-wrap: wrap;
    gap: 0.5rem 1.5rem;
    align-items: center;
    justify-content: center;
  }

  .words {
    max-width: 100%;
  }

  h2 {
    max-width: 24rem;
    color: var(--accent);
    font-size: 1.3rem;
    line-height: 1.2;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .buttons {
    display: flex;
    flex-wrap: wrap;
    gap: 0.4rem;
    justify-content: center;
  }

  .buttons > :global(*) {
    min-height: 2.25rem;
    line-height: 2.25rem;
  }

  .button {
    text-decoration: none;
  }

  .read,
  .read:hover:not(:disabled) {
    color: var(--on-accent);
    background: var(--accent);
  }

  @media (max-width: 860px) {
    h2 {
      max-width: none;
      white-space: normal;
    }

    .words {
      flex-basis: 100%;
      text-align: center;
    }

    .buttons > :global(*) {
      min-height: 2.75rem;
      line-height: 2.75rem;
    }
  }
</style>
