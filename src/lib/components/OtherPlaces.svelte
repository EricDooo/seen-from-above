<script lang="ts">
  import { kindName } from '../kinds.ts'
  import { designFor, townOf } from '../postcards/designs.ts'
  import type { Place } from '../search/places.ts'
  import SmallPhoto from './SmallPhoto.svelte'

  interface Props {
    places: Place[]
    current: Place | null
    onpick: (place: Place) => void
  }
  let { places, current, onpick }: Props = $props()
</script>

<section aria-label="More postcards">
  {#each places as place (place.id)}
    <button
      title={place.name || kindName(place.kind)}
      data-design={designFor(place).name}
      aria-current={place.id === current?.id}
      onclick={() => onpick(place)}
    >
      <span class="paper">
        <span class="photo"><SmallPhoto {place} /></span>
      </span>
      <span class="town">{townOf(place)}</span>
      <small>{kindName(place.kind)}</small>
    </button>
  {/each}
</section>

<style>
  section {
    display: flex;
    gap: 0.85rem;
    padding: 0.5rem 1.5rem;
    overflow-x: auto;
    scrollbar-color: rgb(255 255 255 / 0.4) transparent;
    scrollbar-width: thin;
  }

  button {
    flex: none;
    width: 7.6rem;
    padding: 0;
    color: #fff;
    background: none;
    line-height: 1.25;
    text-align: left;
    container-type: inline-size;
    transition: scale 0.15s;
  }

  button:hover:not(:disabled) {
    background: none;
    scale: 1.06;
  }

  button:nth-child(3n + 1) .paper {
    rotate: -2deg;
  }

  button:nth-child(3n + 2) .paper {
    rotate: 1.5deg;
  }

  .paper {
    display: block;
    padding: 5px;
    background: var(--card);
    box-shadow: 0 4px 10px rgb(0 20 24 / 0.4);
  }

  .photo {
    display: block;
    aspect-ratio: 3 / 2;
    overflow: hidden;
  }

  .town,
  small {
    display: block;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  .town {
    margin-top: 0.4rem;
    font-size: 0.88rem;
  }

  small {
    font-size: 0.78rem;
    opacity: 0.85;
  }

  button[aria-current='true'] .paper {
    outline: 3px solid var(--accent);
    outline-offset: 1px;
  }

  button[aria-current='true'] .town {
    color: var(--accent);
  }

  @media (max-width: 860px) {
    section {
      padding-inline: 1rem;
      scrollbar-width: none;
    }
  }
</style>
