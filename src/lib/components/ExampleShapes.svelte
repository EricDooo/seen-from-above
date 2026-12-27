<script lang="ts">
  interface Props {
    /** The name of each example, and its shape as an SVG path. */
    silhouettes: { name: string; path: string }[]
    /** The name of the one on the drawing board. */
    selected: string | null
    onpick: (name: string) => void
  }
  let { silhouettes, selected, onpick }: Props = $props()
</script>

<div class="examples" role="group" aria-labelledby="examples-heading">
  {#each silhouettes as { name, path } (name)}
    <button
      title={name}
      aria-label={name}
      aria-pressed={name === selected}
      onclick={() => onpick(name)}
    >
      <svg viewBox="4 4 92 92" aria-hidden="true"><path d={path} /></svg>
    </button>
  {/each}
</div>

<style>
  .examples {
    display: grid;
    grid-template-columns: repeat(6, 1fr);
    gap: 0.4rem;
  }

  button {
    aspect-ratio: 1;
    min-height: 0;
    padding: 16%;
  }

  svg {
    display: block;
    width: 100%;
    height: 100%;
    fill: var(--soft);
  }

  button:hover svg {
    fill: var(--ink);
  }

  button[aria-pressed='true'] {
    background: var(--draw);
    border-color: var(--draw);
  }

  button[aria-pressed='true'] svg {
    fill: var(--sheet);
  }

  /* On a phone: two rows that scroll sideways. */
  @media (max-width: 760px) {
    .examples {
      grid-template: repeat(2, 3.4rem) / none;
      grid-auto-flow: column;
      grid-auto-columns: 3.4rem;
      overflow-x: auto;
      padding: 3px;
      margin: -3px;
      scrollbar-width: thin;
    }
  }
</style>
