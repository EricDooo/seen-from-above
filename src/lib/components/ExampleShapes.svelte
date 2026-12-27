<script lang="ts">
  import { EXAMPLES, type Example } from '../drawing/examples.ts'
  import { silhouettePath } from '../drawing/silhouette.ts'

  let { selected, onpick }: { selected: Example | null; onpick: (example: Example) => void } =
    $props()

  const silhouettes = EXAMPLES.map((example) => ({
    example,
    path: silhouettePath(example.region),
  }))
</script>

<div class="examples" role="group" aria-labelledby="examples-heading">
  {#each silhouettes as { example, path } (example.name)}
    <button
      title={example.name}
      aria-label={example.name}
      aria-pressed={example === selected}
      onclick={() => onpick(example)}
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
