<script lang="ts">
  import { goto } from '$app/navigation'
  import { onMount } from 'svelte'
  import { fade } from 'svelte/transition'
  import ExampleShapes from '#lib/components/ExampleShapes.svelte'
  import KindFilter from '#lib/components/KindFilter.svelte'
  import OtherPlaces from '#lib/components/OtherPlaces.svelte'
  import PhotoCredit from '#lib/components/PhotoCredit.svelte'
  import PlaceDetails from '#lib/components/PlaceDetails.svelte'
  import SatellitePhoto from '#lib/components/SatellitePhoto.svelte'
  import ThemeButton from '#lib/components/ThemeButton.svelte'
  import TracingPaper from '#lib/components/TracingPaper.svelte'
  import { Drawing } from '#lib/drawing/drawing.svelte.ts'
  import { EXAMPLES, findExample } from '#lib/drawing/examples.ts'
  import { MASK_SIZE } from '#lib/drawing/strokes.ts'
  import { Finder } from '#lib/finder.svelte.ts'
  import type { Kind } from '#lib/kinds.ts'
  import { placementOnPaper, type ScreenPlacement } from '#lib/satellite/placement.ts'
  import type { Place } from '#lib/search/places.ts'
  import { readLink, writeLink } from '#lib/sharing.ts'
  import { theme } from '#lib/theme.svelte.ts'
  import type { PageProps } from './$types'

  let { data }: PageProps = $props()

  const drawing = new Drawing()
  const finder = new Finder()
  /** Whether the tracing paper lies on the photo. */
  let isDrawing = $state(false)
  let keepDrawing = $state(false)
  /** Where on the photo the drawing was made, so that it can glide from there onto the place. */
  let drawnAt = $state.raw<ScreenPlacement | null>(null)
  let photo: HTMLElement

  /** The address that opens this drawing and this place again. */
  const link = $derived(
    finder.place && finder.lastSearch
      ? writeLink({ ...finder.lastSearch, place: finder.place.id })
      : '',
  )

  onMount(() => theme.follow())
  onMount(() => {
    finder.load().then((loaded) => loaded && !isDrawing && showFirstPlace())
    return () => finder.stop()
  })

  // Keep the address up to date, but leave it plain until something has been clicked.
  $effect(() => {
    const hasClicked = navigator.userActivation?.hasBeenActive ?? true
    if (link && hasClicked) goto(link, { shallow: true, replace: true, reset: false })
  })

  function showFirstPlace() {
    if (openLink()) return
    drawing.useExample(EXAMPLES[0])
    find()
  }

  /** Shows what the address asks for. False if it doesn't ask for anything usable. */
  function openLink(): boolean {
    const shared = readLink(location.hash)
    const example = findExample(shared?.example ?? null)
    if (example) drawing.useExample(example)
    else if (shared?.region) drawing.useShared(shared.region)
    else return false

    isDrawing = false
    finder.kinds = shared!.kinds
    find(shared!.place)
    return true
  }

  /** Looks for places shaped like the drawing. */
  async function find(askedFor: string | null = null) {
    const { outline, example } = drawing
    if (!outline || drawing.isTooSmall) return
    drawnAt = null
    await finder.find(outline, example?.name ?? null, askedFor ?? example?.place ?? null)
  }

  /** The paper stays until a place is found. Then the drawing leaves it, from the spot where it was drawn. */
  async function findDrawing(paper: DOMRect) {
    const search = find()
    drawnAt = placementOnPaper(
      drawing.outline!.polygon,
      MASK_SIZE,
      paper,
      photo.getBoundingClientRect(),
    )
    await search
    if (finder.place) isDrawing = false
  }

  function pickExample(name: string) {
    isDrawing = false
    drawing.useExample(findExample(name)!)
    find()
  }

  function pickPlace(place: Place) {
    drawnAt = null
    finder.select(place)
  }

  function toggleKind(kind: Kind) {
    finder.toggleKind(kind)
    if (finder.places.length && !isDrawing) find()
  }

  function putPaperAway() {
    isDrawing = false
    // The paper was taken out before there was anything to see.
    if (finder.isReady && !finder.places.length) showFirstPlace()
  }
</script>

<svelte:head>
  <title>Seen from Above</title>
  <meta
    name="description"
    content="Draw something and find the real building, castle, pool, golf bunker or park shaped like it."
  />
</svelte:head>

<svelte:window
  onhashchange={() => finder.isReady && openLink()}
  onkeydown={({ key }) => key === 'Escape' && isDrawing && putPaperAway()}
/>

<div class="page" class:drawing={isDrawing}>
  <header>
    <h1>Seen from Above</h1>
    <p>Draw something. Find the real place shaped like it.</p>
  </header>

  <main bind:this={photo}>
    <SatellitePhoto
      place={finder.place}
      drawing={finder.drawing}
      {drawnAt}
      {keepDrawing}
      isCovered={isDrawing}
    />
    {#if isDrawing}
      <TracingPaper
        {drawing}
        canFind={finder.isReady && !finder.isSearching}
        message={finder.place ? '' : `${finder.message.title} ${finder.message.detail}`}
        onfind={findDrawing}
      />
    {:else}
      <div class="found" transition:fade={{ duration: 220 }}>
        <PlaceDetails place={finder.place} message={finder.message} {link} bind:keepDrawing />
        <OtherPlaces places={finder.places} current={finder.place} onpick={pickPlace} />
      </div>
    {/if}
    <PhotoCredit />
  </main>

  <div class="bar">
    {#if isDrawing}
      <button onclick={putPaperAway}>Back to photo</button>
    {:else}
      <button class="main" onclick={() => (isDrawing = true)}>Draw your own</button>
    {/if}
    <ExampleShapes
      silhouettes={data.silhouettes}
      selected={typeof finder.lastSearch?.drawing === 'string' ? finder.lastSearch.drawing : null}
      onpick={pickExample}
    />
    <KindFilter chosen={finder.kinds} ontoggle={toggleKind} />
    <ThemeButton />
  </div>
</div>

<style>
  .page {
    /* How high the credits at the bottom of the photo are. */
    --strip: 26px;
    /* How wide the list of places is. */
    --list: 248px;
    position: relative;
    display: flex;
    flex-direction: column;
    height: 100vh;
    height: 100dvh;
    min-height: 18rem;
    overflow: hidden;
  }

  header {
    position: absolute;
    top: 1.25rem;
    left: 1.5rem;
    z-index: 2;
    color: var(--on-photo);
    text-shadow: 0 1px 10px rgb(11 18 32 / 0.7);
    pointer-events: none;
  }

  .drawing header {
    color: var(--ink);
    text-shadow: none;
  }

  h1 {
    margin: 0;
    font-size: 1.15rem;
    line-height: 1.3;
  }

  header p {
    max-width: 15rem;
    margin: 0.2rem 0 0;
  }

  main {
    position: relative;
    flex: 1;
    min-height: 0;
    color: var(--on-photo);
    overflow: hidden;
  }

  .drawing main {
    color: var(--ink);
  }

  /* Lies over the photo, but lets the pointer through to it. */
  .found {
    position: absolute;
    inset: 0 0 var(--strip);
    display: grid;
    grid-template: minmax(0, 1fr) / minmax(0, 1fr) var(--list);
    background:
      linear-gradient(to top, rgb(11 18 32 / 0.72), transparent 15rem),
      linear-gradient(rgb(11 18 32 / 0.55), transparent 9rem);
    pointer-events: none;
  }

  .found > :global(*) {
    pointer-events: auto;
  }

  .bar {
    position: relative;
    z-index: 2;
    display: flex;
    gap: 0.75rem;
    align-items: center;
    padding: 6px 1rem 6px 1.5rem;
    background: var(--paper);
  }

  .bar > button {
    width: 10.5rem;
  }

  /* A phone on its side. */
  @media (max-height: 520px) {
    header p {
      display: none;
    }
  }

  @media (max-width: 760px) {
    header {
      top: 0.75rem;
      left: 1rem;
    }

    header p {
      max-width: none;
      margin: 0;
      font-size: min(0.9rem, 3.75vw);
    }

    .drawing header p {
      display: none;
    }

    .found {
      grid-template: 1fr auto / minmax(0, 1fr);
      background:
        linear-gradient(to top, rgb(11 18 32 / 0.85), rgb(11 18 32 / 0.6) 11rem, transparent 18rem),
        linear-gradient(rgb(11 18 32 / 0.6), transparent 7rem);
    }

    .bar {
      flex-wrap: wrap;
      gap: 0 0.25rem;
      padding: 0 1rem 10px;
    }

    .bar > button {
      flex: 1 0 auto;
      width: auto;
    }

    /* The shapes get a row of their own. */
    .bar > :global(.examples) {
      flex: 0 0 calc(100% + 2rem);
      order: -1;
      margin: 0 -1rem;
      padding: 0 0.5rem;
    }
  }
</style>
