<script lang="ts">
  import { goto } from '$app/navigation'
  import { onMount } from 'svelte'
  import DrawingBoard from '#lib/components/DrawingBoard.svelte'
  import ExampleShapes from '#lib/components/ExampleShapes.svelte'
  import KindFilter from '#lib/components/KindFilter.svelte'
  import OtherPlaces from '#lib/components/OtherPlaces.svelte'
  import PlaceDetails from '#lib/components/PlaceDetails.svelte'
  import SatellitePhoto from '#lib/components/SatellitePhoto.svelte'
  import { Drawing } from '#lib/drawing/drawing.svelte.ts'
  import { EXAMPLES, findExample } from '#lib/drawing/examples.ts'
  import { Finder } from '#lib/finder.svelte.ts'
  import type { Kind } from '#lib/kinds.ts'
  import { readLink, writeLink } from '#lib/sharing.ts'
  import { theme } from '#lib/theme.svelte.ts'
  import type { PageProps } from './$types'

  let { data }: PageProps = $props()

  const PHONE_WIDTH = 760

  const drawing = new Drawing()
  const finder = new Finder()
  let keepDrawing = $state(false)
  let result: HTMLElement

  /** The address that opens this drawing and this place again. */
  const link = $derived(
    finder.place && finder.lastSearch
      ? writeLink({ ...finder.lastSearch, place: finder.place.id })
      : '',
  )

  onMount(() => theme.follow())
  onMount(() => {
    finder.load().then((loaded) => loaded && showFirstPlace())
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

    finder.kinds = shared!.kinds
    find(shared!.place)
    return true
  }

  function find(askedFor: string | null = null) {
    const { outline, example } = drawing
    if (!outline || !finder.isReady) return
    if (drawing.isTooSmall) {
      finder.say('Too small to match', 'Draw something bigger, or join the lines up.')
      return
    }
    finder.find(outline, example?.name ?? null, askedFor ?? example?.place ?? null)
  }

  /** For the buttons that start a search. On a phone the photo is further down, so go there. */
  function findAndLook() {
    find()
    if (innerWidth > PHONE_WIDTH) return
    const prefersStill = matchMedia('(prefers-reduced-motion: reduce)').matches
    result.scrollIntoView({ behavior: prefersStill ? 'auto' : 'smooth' })
  }

  function pickExample(name: string) {
    drawing.useExample(findExample(name)!)
    findAndLook()
  }

  function toggleKind(kind: Kind) {
    finder.toggleKind(kind)
    if (finder.places.length) find()
  }
</script>

<svelte:head>
  <title>Seen from Above</title>
  <meta
    name="description"
    content="Draw something and find the real building, castle, pool, golf bunker or park shaped like it."
  />
</svelte:head>

<svelte:window onhashchange={() => finder.isReady && openLink()} />

<div class="page">
  <header>
    <h1>Seen from Above</h1>
    <p>Draw something. Find the real place shaped like it.</p>
    <button class="theme" onclick={() => theme.toggle()}>
      {theme.current === 'dark' ? 'Light theme' : 'Dark theme'}
    </button>
  </header>

  <main>
    <section aria-labelledby="drawing-heading">
      <h2 id="drawing-heading">Your drawing</h2>
      <DrawingBoard {drawing} />
      <div class="actions">
        <button
          class="find"
          disabled={!drawing.outline || !finder.isReady || finder.isSearching}
          onclick={findAndLook}
        >
          Find the place
        </button>
        {#if !drawing.isReadyMade}
          <button disabled={!drawing.strokes.length} onclick={() => drawing.undo()}>Undo</button>
        {/if}
        <button disabled={!drawing.outline} onclick={() => drawing.clear()}>Clear</button>
      </div>

      <h3 id="examples-heading">Or try one</h3>
      <ExampleShapes
        silhouettes={data.silhouettes}
        selected={drawing.example?.name ?? null}
        onpick={pickExample}
      />
    </section>

    <section aria-labelledby="place-heading" bind:this={result}>
      <h2 id="place-heading">The real place</h2>
      <SatellitePhoto place={finder.place} drawing={finder.drawing} {keepDrawing} />
      <PlaceDetails place={finder.place} message={finder.message} {link} bind:keepDrawing />

      {#if finder.places.length}
        <h3>Other places that look like it</h3>
        <OtherPlaces
          places={finder.places}
          current={finder.place}
          onpick={(place) => finder.select(place)}
        />
      {/if}

      <h3 id="kinds-heading">Search in</h3>
      <KindFilter chosen={finder.kinds} ontoggle={toggleKind} />
    </section>
  </main>

  <footer>
    Outlines &copy; <a href="https://www.openstreetmap.org/copyright">
      OpenStreetMap contributors
    </a>. The satellite photos are for viewing here only: by using them you agree to follow
    <a href="https://www.esri.com/en-us/legal/requirements/arcgis-location-platform-agreement">
      Esri's terms
    </a>. Your drawing stays in your browser unless you share its link.
  </footer>
</div>

<style>
  .page {
    display: flex;
    flex-direction: column;
    max-width: 96.5rem;
    min-height: 100vh;
    margin: 0 auto;
    padding: 1.25rem 1.25rem 0.75rem;
  }

  header {
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    gap: 0.15rem 1rem;
    margin-bottom: 0.9rem;
  }

  header p {
    margin: 0;
    color: var(--soft);
    font-size: 1.05rem;
  }

  .theme {
    margin-left: auto;
    align-self: center;
  }

  main {
    flex: 1;
    display: grid;
    grid-template-columns: 20rem minmax(0, 1fr);
    align-content: start;
    gap: 1.25rem 1.5rem;
  }

  .actions {
    display: flex;
    flex-wrap: wrap;
    gap: 0.5rem;
    margin-top: 0.65rem;
  }

  .find {
    flex: 1;
    color: var(--ground);
    background: var(--ink);
    border-color: var(--ink);
    font-weight: 600;
  }

  footer {
    margin-top: 1.5rem;
    color: var(--soft);
    font-size: 0.82rem;
  }

  @media (max-width: 760px) {
    .page {
      padding: 1rem 1rem 0.75rem;
    }

    header {
      align-items: center;
    }

    header p {
      order: 1;
      flex-basis: 100%;
    }

    main {
      grid-template-columns: minmax(0, 1fr);
    }
  }
</style>
