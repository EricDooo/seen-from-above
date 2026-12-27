<script lang="ts">
  import { KINDS, type Kind } from '../kinds.ts'

  interface Props {
    chosen: Kind[]
    /** Whether that is every kind there is. */
    hasAll: boolean
    ontoggle: (kind: Kind) => void
    onall: () => void
  }
  let { chosen, hasAll, ontoggle, onall }: Props = $props()

  const isBuilding = ({ group }: (typeof KINDS)[number]) =>
    group === 'building' || group === 'castle'
  const SECTIONS = [
    { title: 'Buildings', kinds: KINDS.filter(isBuilding) },
    { title: 'Not buildings', kinds: KINDS.filter((kind) => !isBuilding(kind)) },
  ]
</script>

<div class="kinds">
  <button aria-pressed={hasAll} onclick={onall}>Everything</button>
  {#each SECTIONS as { title, kinds } (title)}
    <fieldset>
      <legend>{title}</legend>
      {#each kinds as { id, many } (id)}
        <button aria-pressed={!hasAll && chosen.includes(id)} onclick={() => ontoggle(id)}>
          {many}
        </button>
      {/each}
    </fieldset>
  {/each}
</div>

<style>
  .kinds {
    padding: 0.4rem 1.4rem 1.2rem;
  }

  fieldset {
    display: flex;
    flex-wrap: wrap;
    gap: 0.4rem;
    margin: 0;
    padding: 0;
    border: 0;
  }

  legend {
    padding: 0.7rem 0 0.35rem;
  }

  button {
    min-height: 2.1rem;
    padding: 0 0.7rem;
    color: #fff;
    background: rgb(255 255 255 / 0.14);
    border-radius: 2rem;
    font-size: 0.88rem;
  }

  button:hover:not(:disabled) {
    background: rgb(255 255 255 / 0.26);
  }

  button[aria-pressed='true'],
  button[aria-pressed='true']:hover {
    color: var(--on-accent);
    background: var(--accent);
  }

  @media (max-width: 860px) {
    .kinds {
      padding-inline: 1rem;
    }

    button {
      min-height: 2.6rem;
    }
  }
</style>
