<script lang="ts">
  import { kindName } from '../kinds.ts'
  import type { Place } from '../search/places.ts'
  import CopyLinkButton from './CopyLinkButton.svelte'

  interface Props {
    place: Place | null
    /** Shown while there is no place. */
    message: { title: string; detail: string }
    /** The address of this result. */
    link: string
    keepDrawing: boolean
  }
  let { place, message, link, keepDrawing = $bindable() }: Props = $props()

  /** "Golf bunker near Vail" */
  const description = $derived(
    place ? kindName(place.kind) + (place.town ? ` near ${place.town}` : '') : '',
  )

  function likeness({ fit }: Place): string {
    if (fit.score < 14) return 'Very close match'
    if (fit.score < 22) return 'Good likeness'
    return 'A bit of a stretch'
  }

  /** The address of a page such as `fr:Tour Eiffel`. */
  function wikipediaAddress(page: string): string | null {
    const [, language, title] = /^([a-z-]{2,12}):(.+)$/.exec(page) ?? []
    if (!title) return null
    return `https://${language}.wikipedia.org/wiki/${encodeURIComponent(title.replaceAll(' ', '_'))}`
  }
</script>

<div class="details">
  <div aria-live="polite">
    {#if place}
      <h2 class:long={(place.name || description).length > 24}>{place.name || description}</h2>
      <p>{place.name ? `${description}. ` : ''}{likeness(place)}.</p>
    {:else}
      <h2>{message.title}</h2>
      <p>{message.detail}</p>
    {/if}
  </div>
  {#if place}
    {@const article = wikipediaAddress(place.wikipedia)}
    <div class="more">
      <button aria-pressed={keepDrawing} onclick={() => (keepDrawing = !keepDrawing)}>
        {keepDrawing ? 'Hide my drawing' : 'Show my drawing'}
      </button>
      <CopyLinkButton {link} />
      {#if article}
        <a href={article} target="_blank" rel="noopener">Read about it</a>
      {/if}
      <a href="https://www.openstreetmap.org/{place.id}" target="_blank" rel="noopener">
        See it on the map
      </a>
    </div>
  {/if}
</div>

<style>
  .details {
    align-self: end;
    justify-self: start;
    max-width: 38rem;
    padding: 0 1.5rem 1.25rem;
    text-shadow: 0 1px 10px rgb(11 18 32 / 0.7);
  }

  h2 {
    margin: 0;
    font-size: clamp(1.75rem, 1rem + 2.4vw, 3rem);
    font-weight: 700;
    line-height: 1.08;
    letter-spacing: -0.02em;
    overflow-wrap: anywhere;
    text-wrap: balance;
  }

  h2.long {
    font-size: clamp(1.4rem, 1rem + 1.3vw, 2.1rem);
  }

  p {
    margin: 0.4rem 0 0;
    font-size: 1.05rem;
  }

  .more {
    display: flex;
    flex-wrap: wrap;
    gap: 0.5rem 1rem;
    align-items: center;
    margin-top: 0.9rem;
    text-shadow: none;
  }

  .more :global(button) {
    margin-right: -0.5rem;
    box-shadow: inset 0 0 0 1px var(--rule);
  }

  a {
    text-shadow: 0 1px 6px var(--night);
  }

  a:first-of-type {
    margin-left: 0.5rem;
  }

  @media (max-height: 520px) {
    .details h2 {
      font-size: 1.4rem;
    }
  }

  @media (max-width: 760px) {
    .details {
      padding: 0 1rem 0.5rem;
    }

    p {
      margin-top: 0.2rem;
      font-size: 0.95rem;
    }

    .more {
      gap: 0.4rem 0.9rem;
      margin-top: 0.6rem;
      font-size: 0.9rem;
    }

    a:first-of-type {
      margin-left: 0;
    }

    .more :global(button) {
      min-height: 2.5rem;
      margin-right: -0.4rem;
      padding: 0 0.75rem;
    }
  }
</style>
