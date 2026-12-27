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
  <div class="caption" aria-live="polite">
    {#if place}
      {@const article = wikipediaAddress(place.wikipedia)}
      <strong>{place.name || description}</strong>
      <span>
        {likeness(place)}.
        {#if place.name}{description}.{/if}
        {#if article}
          <a href={article} target="_blank" rel="noopener">Read about it</a>
        {/if}
        <a href="https://www.openstreetmap.org/{place.id}" target="_blank" rel="noopener">
          See it on the map
        </a>
      </span>
    {:else}
      <strong>{message.title}</strong>
      <span>{message.detail}</span>
    {/if}
  </div>
  {#if place}
    <div class="tools">
      <button
        class="toggle"
        aria-pressed={keepDrawing}
        onclick={() => (keepDrawing = !keepDrawing)}
      >
        Show my drawing
      </button>
      <CopyLinkButton {link} />
    </div>
  {/if}
</div>

<style>
  .details {
    display: flex;
    flex-wrap: wrap;
    justify-content: space-between;
    gap: 0.6rem 1.5rem;
    margin-top: 0.65rem;
  }

  .caption {
    flex: 1 1 18rem;
    min-height: 3.4rem;
    display: flex;
    flex-direction: column;
    line-height: 1.3;
  }

  strong {
    font-size: 1.45rem;
    line-height: 1.15;
    overflow-wrap: anywhere;
  }

  span {
    color: var(--soft);
  }

  a {
    margin-right: 0.5rem;
    white-space: nowrap;
  }

  .tools {
    display: flex;
    flex-wrap: wrap;
    gap: 0.5rem;
  }

  .toggle[aria-pressed='true'] {
    color: var(--ground);
    background: var(--ink);
    border-color: var(--ink);
  }
</style>
