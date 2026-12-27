<script lang="ts">
  import { KINDS, type Kind } from '../kinds.ts'

  let { chosen, ontoggle }: { chosen: Kind[]; ontoggle: (kind: Kind) => void } = $props()
</script>

<div class="kinds" role="group" aria-labelledby="kinds-heading">
  {#each KINDS as { id, many } (id)}
    <button
      style:--colour="var(--{id})"
      aria-pressed={chosen.includes(id)}
      onclick={() => ontoggle(id)}
    >
      <i></i>{many}
    </button>
  {/each}
</div>

<style>
  .kinds {
    display: flex;
    flex-wrap: wrap;
    gap: 0.5rem;
  }

  button {
    padding: 0.3rem 0.7rem;
  }

  i {
    display: inline-block;
    width: 0.8rem;
    height: 0.8rem;
    margin-right: 0.45rem;
    vertical-align: -1px;
    border: 2px solid var(--colour);
    border-radius: 3px;
    background: var(--colour);
  }

  button[aria-pressed='false'] {
    color: var(--soft);
    background: transparent;
  }

  button[aria-pressed='false'] i {
    background: transparent;
  }
</style>
