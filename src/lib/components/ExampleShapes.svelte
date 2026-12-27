<script lang="ts">
  interface Props {
    /** The name of each example, and its shape as an SVG path. */
    silhouettes: { name: string; path: string }[]
    /** The name of the one on the stamp. */
    selected: string | null
    onpick: (name: string) => void
  }
  let { silhouettes, selected, onpick }: Props = $props()
</script>

<div class="outlines" role="group" aria-label="Outlines to pick from">
  {#each silhouettes as { name, path } (name)}
    <button aria-pressed={name === selected} onclick={() => onpick(name)}>
      <span class="perforated">
        <svg viewBox="-6 -6 112 112" aria-hidden="true"><path d={path} /></svg>
      </span>
      {name}
    </button>
  {/each}
</div>

<style>
  .outlines {
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    grid-auto-rows: minmax(82px, auto);
    gap: 0.4rem 0.2rem;
    padding: 0.4rem 1rem 1rem;
  }

  button {
    display: grid;
    gap: 0.15rem;
    align-content: start;
    justify-items: center;
    padding: 0.2rem 0;
    color: #fff;
    background: none;
    font-size: 0.76rem;
    line-height: 1.15;
    white-space: normal;
    transition: scale 0.12s;
  }

  button:hover:not(:disabled) {
    background: none;
    scale: 1.1;
  }

  span {
    --hole: 8px;
    width: 56px;
    padding: 5px;
    background: #fff;
  }

  svg {
    display: block;
    fill: #fff;
    background: var(--table);
  }

  button[aria-pressed='true'] {
    color: var(--accent);
  }

  button[aria-pressed='true'] span {
    background: var(--accent);
  }

  button[aria-pressed='true'] svg {
    background: var(--stamp-red);
  }

  /* On a phone: two rows that scroll sideways. */
  @media (max-width: 860px) {
    .outlines {
      grid-template: 92px 92px / none;
      grid-auto-flow: column;
      grid-auto-rows: auto;
      grid-auto-columns: 4.7rem;
      overflow: auto hidden;
      scrollbar-width: none;
    }
  }
</style>
