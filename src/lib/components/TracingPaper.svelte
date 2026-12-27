<script lang="ts">
  import { fade } from 'svelte/transition'
  import type { Drawing } from '../drawing/drawing.svelte.ts'
  import DrawingBoard from './DrawingBoard.svelte'

  interface Props {
    drawing: Drawing
    /** Whether a search can start: the outlines have arrived and no other search is running. */
    canFind: boolean
    /** Something to tell about the last search, or about loading. */
    message: string
    /** Gets where on the screen the drawing was made. */
    onfind: (paper: DOMRect) => void
  }
  let { drawing, canFind, message, onfind }: Props = $props()

  let board: DrawingBoard

  const hasLines = $derived(!drawing.isReadyMade && drawing.strokes.length > 0)
  const isEmpty = $derived(!hasLines && !drawing.current)
  const hasLoosePieces = $derived((drawing.outline?.pieces ?? 0) > 1 && !drawing.current)

  const hint = $derived.by(() => {
    if (isEmpty) return 'Draw an outline. It fills in by itself.'
    if (drawing.isTooSmall && !drawing.current)
      return 'That is too small to match. Draw something bigger.'
    if (hasLoosePieces) return 'Only the biggest piece counts. Join the pieces to use them all.'
    return message
  })
</script>

<div class="paper" transition:fade={{ duration: 220 }}>
  <div class="board"><DrawingBoard {drawing} bind:this={board} /></div>
  <div class="tools">
    <p aria-live="polite">{hint}</p>
    <button
      class="main"
      disabled={!hasLines || drawing.isTooSmall || !canFind}
      onclick={() => onfind(board.box())}
    >
      Find it
    </button>
    <button disabled={!hasLines} onclick={() => drawing.undo()}>Undo</button>
    <button disabled={!hasLines} onclick={() => drawing.clear()}>Clear</button>
  </div>
</div>

<style>
  .paper {
    position: absolute;
    inset: 0;
    z-index: 1;
    container-type: size;
    background: color-mix(in srgb, var(--paper) 84%, transparent);
  }

  .board {
    position: absolute;
    inset: 0 0 var(--strip);
    width: min(100cqw - 2rem, 100cqh - var(--strip) - 3rem);
    height: fit-content;
    margin: auto;
  }

  .tools {
    position: absolute;
    bottom: calc(var(--strip) + 1.5rem);
    left: 1.5rem;
    display: flex;
    flex-wrap: wrap;
    gap: 0.5rem;
    width: 15rem;
  }

  .tools button:not(.main) {
    flex: 1;
    box-shadow: inset 0 0 0 1px var(--rule);
  }

  .main {
    flex: 1 0 100%;
    min-height: 3.25rem;
    font-size: 1.15rem;
  }

  p {
    flex: 1 0 100%;
    margin: 0 0 0.5rem;
    font-size: 1.15rem;
    line-height: 1.35;
    text-wrap: balance;
  }

  /* No room beside the drawing: the buttons go under it. */
  @container (max-aspect-ratio: 8 / 5) {
    .board {
      inset: 2.75rem 0 calc(var(--strip) + 7rem);
      width: min(100cqw - 2rem, 100cqh - var(--strip) - 10.5rem);
    }

    .tools {
      right: 1rem;
      bottom: calc(var(--strip) + 0.75rem);
      left: 1rem;
      width: auto;
      max-width: 32rem;
      margin: 0 auto;
      text-align: center;
    }

    .main {
      flex: 3;
      order: 1;
      min-height: 2.75rem;
    }

    p {
      font-size: 1rem;
    }
  }
</style>
