<script lang="ts">
  import { KINDS, type Kind } from '../kinds.ts'

  let { chosen, ontoggle }: { chosen: Kind[]; ontoggle: (kind: Kind) => void } = $props()

  let isOpen = $state(false)
  let filter: HTMLElement

  const summary = $derived.by(() => {
    if (chosen.length === KINDS.length) return 'All places'
    if (chosen.length > 1) return `${chosen.length} kinds`
    return `Only ${KINDS.find(({ id }) => id === chosen[0])!.many.toLowerCase()}`
  })

  const closeIfOutside = ({ target }: Event) => {
    if (!filter.contains(target as Node)) isOpen = false
  }
</script>

<svelte:window
  onpointerdown={closeIfOutside}
  onfocusin={closeIfOutside}
  onkeydown={({ key }) => key === 'Escape' && (isOpen = false)}
/>

<div class="filter" bind:this={filter}>
  <button aria-expanded={isOpen} aria-controls="kinds" onclick={() => (isOpen = !isOpen)}>
    <span>{summary}</span>
    <svg viewBox="0 0 12 8" width="12" aria-hidden="true"><path d="M1 7l5-5 5 5" /></svg>
  </button>
  {#if isOpen}
    <fieldset id="kinds">
      <legend>Look for</legend>
      {#each KINDS as { id, many } (id)}
        <label>
          <input type="checkbox" checked={chosen.includes(id)} onclick={() => ontoggle(id)} />
          {many}
        </label>
      {/each}
    </fieldset>
  {/if}
</div>

<style>
  .filter {
    position: relative;
    min-width: 0;
  }

  button {
    max-width: 100%;
    display: flex;
    gap: 0.6rem;
    align-items: center;
    padding: 0 0.25rem 0 0.75rem;
    background: none;
  }

  span {
    overflow: hidden;
    text-overflow: ellipsis;
  }

  svg {
    flex: none;
    fill: none;
    stroke: currentColor;
    stroke-width: 2;
  }

  button[aria-expanded='true'] svg {
    transform: scaleY(-1);
  }

  fieldset {
    position: absolute;
    right: 0;
    bottom: calc(100% + 0.75rem);
    z-index: 2;
    width: max-content;
    margin: 0;
    padding: 0.75rem 1.25rem 0.75rem 1rem;
    background: var(--paper);
    border: 0;
    border-radius: 4px;
    box-shadow: 0 4px 24px rgb(11 18 32 / 0.35);
  }

  legend {
    float: left;
    padding: 0;
    font-weight: 700;
  }

  label {
    display: flex;
    clear: both;
    gap: 0.6rem;
    align-items: center;
    min-height: 2.5rem;
    cursor: pointer;
  }

  input {
    width: 1.15rem;
    height: 1.15rem;
    margin: 0;
    accent-color: var(--draw);
  }
</style>
