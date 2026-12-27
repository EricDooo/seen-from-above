<script lang="ts">
  import type { Drawing } from '../drawing/drawing.svelte.ts'
  import DrawingBoard from './DrawingBoard.svelte'

  let { drawing, isSearching }: { drawing: Drawing; isSearching: boolean } = $props()

  const isEmpty = $derived(!drawing.isReadyMade && !drawing.strokes.length && !drawing.current)

  const hint = $derived.by(() => {
    if (isEmpty || drawing.current) return ''
    if (drawing.isTooSmall) return 'Too small to match. Draw something bigger.'
    if ((drawing.outline?.pieces ?? 0) > 1) return 'Only the biggest piece counts. Join them up.'
    return isSearching ? 'Looking for your postcard…' : ''
  })
</script>

<div class="stamp perforated">
  <div class="ink">
    <DrawingBoard {drawing} />
    {#if isEmpty}<p class="invitation">Draw here</p>{/if}
  </div>
</div>
<div class="tools">
  <button disabled={!drawing.strokes.length} onclick={() => drawing.undo()}>Undo</button>
  <button onclick={() => drawing.clear()}>Draw a new one</button>
</div>
<p class="hint" aria-live="polite">{hint}</p>

<style>
  /* 11 holes on each side. */
  .stamp {
    --width: clamp(9.5rem, 30vh, 16.5rem);
    --hole: calc(var(--width) / 11);
    width: var(--width);
    margin: 0 auto;
    padding: calc(var(--width) / 13);
    background: #fff;
  }

  .ink {
    --draw: #fff;
    position: relative;
    background: var(--stamp-red);
  }

  .invitation {
    position: absolute;
    inset: 0;
    display: grid;
    place-items: center;
    font:
      400 2rem Yellowtail,
      cursive;
    pointer-events: none;
  }

  .tools {
    display: flex;
    gap: 0.5rem;
    justify-content: center;
    margin-top: 0.6rem;
  }

  .tools button {
    min-height: 2.25rem;
  }

  .hint {
    min-height: 1.5rem;
    padding-top: 0.2rem;
    font-size: 0.85rem;
    text-align: center;
  }

  @media (max-width: 860px) {
    .stamp {
      --width: min(17rem, 70vw);
    }

    .tools button {
      min-height: 2.75rem;
    }
  }
</style>
