<script lang="ts">
  interface Props {
    /** The name of each example, and its shape as an SVG path. */
    silhouettes: { name: string; path: string }[]
    /** The name of the one that was searched for. */
    selected: string | null
    onpick: (name: string) => void
  }
  let { silhouettes, selected, onpick }: Props = $props()
</script>

<div class="examples" role="group" aria-label="Or pick a ready-made shape">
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
    display: flex;
    flex: 1;
    min-width: 0;
    overflow-x: auto;
    scrollbar-width: none;
  }

  button {
    flex: 1 0 27px;
    display: grid;
    place-items: center;
    height: 3.25rem;
    padding: 0;
    background: none;
  }

  svg {
    width: 90%;
    max-width: 28px;
    fill: var(--ink);
    transition: transform 0.12s;
  }

  button:hover svg {
    transform: scale(1.3);
  }

  button:hover:not(:disabled) {
    background: none;
  }

  button[aria-pressed='true'] svg {
    fill: var(--draw);
    transform: scale(1.2);
  }

  /* Not enough room for all thirty beside each other. */
  @media (761px <= width <= 1270px) and (height > 520px) {
    .examples {
      flex-wrap: wrap;
    }

    button {
      flex-basis: 6.2%;
      height: 2.5rem;
    }
  }

  @media (max-width: 760px) {
    button {
      flex-basis: 3.1rem;
    }

    svg {
      width: 31px;
      max-width: none;
    }
  }

  @media (prefers-reduced-motion: reduce) {
    svg {
      transition: none;
    }
  }
</style>
