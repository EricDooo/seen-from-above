<script lang="ts">
  import { goto } from '$app/navigation'
  import { onMount } from 'svelte'
  import AboutData from '#lib/components/AboutData.svelte'
  import ExampleShapes from '#lib/components/ExampleShapes.svelte'
  import KindPicker from '#lib/components/KindPicker.svelte'
  import OtherPlaces from '#lib/components/OtherPlaces.svelte'
  import PlaceDetails from '#lib/components/PlaceDetails.svelte'
  import Postcard from '#lib/components/Postcard.svelte'
  import StampMaker from '#lib/components/StampMaker.svelte'
  import ThemeButton from '#lib/components/ThemeButton.svelte'
  import WikipediaPanel from '#lib/components/WikipediaPanel.svelte'
  import { Drawing } from '#lib/drawing/drawing.svelte.ts'
  import { EXAMPLES, findExample } from '#lib/drawing/examples.ts'
  import { Finder } from '#lib/finder.svelte.ts'
  import type { Kind } from '#lib/kinds.ts'
  import type { Place } from '#lib/search/places.ts'
  import { readLink, writeLink } from '#lib/sharing.ts'
  import { theme } from '#lib/theme.svelte.ts'
  import type { PageProps } from './$types'

  let { data }: PageProps = $props()

  /** A drawing is looked up by itself, this long after the last line. */
  const PAUSE_MS = 700

  const drawing = new Drawing()
  const finder = new Finder()
  let tab = $state<'outlines' | 'kinds'>('outlines')
  let keepDrawing = $state(false)
  let isReading = $state(false)
  let postcard: HTMLElement

  /** The address that opens this drawing and this place again. */
  const link = $derived(
    finder.place && finder.lastSearch
      ? writeLink({ ...finder.lastSearch, place: finder.place.id })
      : '',
  )

  onMount(() => theme.follow())
  onMount(() => {
    const hasStarted = () => drawing.strokes.length > 0 || drawing.current !== null
    finder.load().then((loaded) => loaded && !hasStarted() && showFirstPlace())
    return () => finder.stop()
  })

  $effect(() => {
    if (!finder.isReady || drawing.current || !drawing.strokes.length) return
    const timer = setTimeout(find, PAUSE_MS)
    return () => clearTimeout(timer)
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

  /** Looks for places shaped like the drawing. */
  function find(askedFor: string | null = null) {
    const { outline, example } = drawing
    if (!outline || drawing.isTooSmall) return
    finder.find(outline, example?.name ?? null, askedFor ?? example?.place ?? null)
  }

  function pickExample(name: string) {
    drawing.useExample(findExample(name)!)
    find()
    showPostcard()
  }

  function pickPlace(place: Place) {
    finder.select(place)
    showPostcard()
  }

  function toggleKind(kind: Kind) {
    finder.toggleKind(kind)
    find()
  }

  function chooseAllKinds() {
    finder.chooseAllKinds()
    find()
  }

  /** On a phone the postcard may have scrolled out of sight. */
  const showPostcard = () => postcard.scrollIntoView({ block: 'nearest' })
</script>

<svelte:head>
  <title>Seen from Above</title>
  <meta
    name="description"
    content="Draw a stamp, and get a postcard from the real building, castle, pool, golf bunker or park shaped like it."
  />
</svelte:head>

<svelte:window onhashchange={() => finder.isReady && openLink()} />

<div class="page" class:reading={isReading}>
  <div class="side">
    <header>
      <h1>Seen from Above</h1>
      <ThemeButton />
      <p>Draw a stamp. A postcard arrives from the real place shaped like it.</p>
    </header>
    <div class="maker"><StampMaker {drawing} isSearching={finder.isSearching} /></div>
    <div class="pickers">
      <div class="tabs">
        <button aria-pressed={tab === 'outlines'} onclick={() => (tab = 'outlines')}>
          Outlines
        </button>
        <button aria-pressed={tab === 'kinds'} onclick={() => (tab = 'kinds')}>
          Building types{finder.hasAllKinds ? '' : ` (${finder.kinds.length})`}
        </button>
      </div>
      <div class="picker">
        {#if tab === 'outlines'}
          <ExampleShapes
            silhouettes={data.silhouettes}
            selected={drawing.example?.name ?? null}
            onpick={pickExample}
          />
        {:else}
          <KindPicker
            chosen={finder.kinds}
            hasAll={finder.hasAllKinds}
            ontoggle={toggleKind}
            onall={chooseAllKinds}
          />
        {/if}
      </div>
    </div>
  </div>

  <main>
    <div class="table" bind:this={postcard}>
      <div class="fit">
        <Postcard
          place={finder.place}
          drawing={finder.drawing}
          message={finder.message}
          {keepDrawing}
        />
      </div>
    </div>
    <div class="about">
      {#if finder.place}
        <PlaceDetails place={finder.place} {link} bind:isReading bind:keepDrawing />
      {/if}
    </div>
    <div class="others">
      <OtherPlaces places={finder.places} current={finder.place} onpick={pickPlace} />
    </div>
    <div class="credits"><AboutData /></div>
  </main>

  {#if isReading}
    <div class="reader">
      <WikipediaPanel name={finder.place?.wikipedia ?? ''} onclose={() => (isReading = false)} />
    </div>
  {/if}
</div>

<style>
  .page {
    display: grid;
    grid-template: minmax(0, 1fr) / 20rem minmax(0, 1fr);
    height: 100dvh;
    min-height: 34rem;
    overflow: hidden;
  }

  .page.reading {
    grid-template-columns: 20rem minmax(0, 1fr) 26rem;
  }

  .side {
    display: flex;
    flex-direction: column;
    min-height: 0;
    background: var(--side);
  }

  header {
    display: grid;
    grid-template-columns: 1fr auto;
    align-items: center;
    padding: 0.8rem 0.9rem 0.7rem 1.4rem;
  }

  header p {
    grid-column: 1 / -1;
    padding-right: 0.5rem;
  }

  h1 {
    font:
      400 2.5rem/1.1 Yellowtail,
      cursive;
  }

  .pickers {
    flex: 1;
    display: flex;
    flex-direction: column;
    min-height: 0;
  }

  .tabs {
    display: grid;
    grid-template-columns: 2fr 3fr;
    padding: 0 1rem;
    border-bottom: 1px solid rgb(255 255 255 / 0.25);
  }

  .tabs button {
    color: #fff;
    background: none;
    border-bottom: 3px solid transparent;
    border-radius: 0;
  }

  .tabs button:hover {
    background: rgb(255 255 255 / 0.1);
  }

  .tabs button[aria-pressed='true'] {
    color: var(--accent);
    border-color: var(--accent);
  }

  .picker {
    flex: 1;
    min-height: 0;
    overflow-y: auto;
    scrollbar-color: rgb(255 255 255 / 0.4) transparent;
    scrollbar-width: thin;
  }

  main {
    display: flex;
    flex-direction: column;
    min-width: 0;
    min-height: 0;
    padding: 1.1rem 0 0.3rem;
  }

  /* The postcard is as big as the table allows. */
  .table {
    flex: 1;
    display: grid;
    place-items: center;
    min-height: 0;
    margin: 0 1.5rem;
    container-type: size;
  }

  .fit {
    width: min(99cqw, 147cqh);
  }

  .about {
    min-height: 3.6rem;
    padding: 0.8rem 1.5rem 0.3rem;
  }

  .reader {
    display: grid;
    min-height: 0;
  }

  /* Not enough room for three columns: while reading, the panel takes the place of the stamp. */
  @media (861px <= width < 1250px) {
    .page.reading {
      grid-template-columns: minmax(0, 1fr) 26rem;
    }

    .reading .side {
      display: none;
    }
  }

  /* On a phone everything goes in one column, with the stamp right under the postcard. */
  @media (max-width: 860px) {
    .page {
      display: flex;
      flex-direction: column;
      height: auto;
      overflow: visible;
    }

    .side,
    main {
      display: contents;
    }

    header {
      order: 1;
      padding: 0.6rem 0.6rem 0.5rem 1rem;
    }

    h1 {
      font-size: 2.1rem;
    }

    .table {
      flex: none;
      order: 2;
      height: 66vw;
      margin: 0 0.9rem;
      scroll-margin-top: 0.6rem;
    }

    .about {
      order: 3;
      min-height: 7rem;
      padding: 0.8rem 1rem;
    }

    .maker {
      order: 4;
    }

    .pickers {
      flex: none;
      order: 5;
    }

    .others {
      order: 6;
      padding-top: 0.5rem;
    }

    .credits {
      order: 7;
    }

    .reader {
      position: fixed;
      inset: 18dvh 0 0;
      z-index: 1;
    }
  }
</style>
