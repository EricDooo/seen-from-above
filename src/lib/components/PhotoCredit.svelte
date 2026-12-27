<script lang="ts">
  import { onMount } from 'svelte'
  import { photoSuppliers } from '../satellite/photos.ts'

  // Esri's terms require this strip: its own name, and the suppliers of the photos, on the photo itself.
  let suppliers = $state(
    'Source: Esri, Vantor, GeoEye, Earthstar Geographics, CNES/Airbus DS, USDA, USGS, AeroGRID, IGN, and the GIS User Community',
  )
  /** On a phone the suppliers don't fit on one line, so there they can be opened up. */
  let isOpen = $state(false)

  onMount(async () => {
    try {
      suppliers = (await photoSuppliers()) || suppliers
    } catch {
      // Keep the list above.
    }
  })
</script>

<div class="credit" class:open={isOpen}>
  <a href="https://www.esri.com">Powered by Esri</a>
  <span id="photo-suppliers">{suppliers}</span>
  <button aria-expanded={isOpen} aria-controls="photo-suppliers" onclick={() => (isOpen = !isOpen)}>
    {isOpen ? 'Less' : 'More'}
  </button>
</div>

<style>
  .credit {
    position: absolute;
    inset: auto 0 0;
    display: flex;
    flex-wrap: wrap;
    gap: 0 0.5rem;
    padding: 0.2rem 0.5rem;
    color: var(--credit-ink);
    background: var(--credit);
    font:
      12px/1.35 'Avenir Next',
      'Helvetica Neue',
      Helvetica,
      Arial,
      sans-serif;
  }

  button {
    display: none;
    min-height: 0;
    padding: 0;
    border: 0;
    background: none;
    font: inherit;
    text-decoration: underline;
  }

  @media (max-width: 760px) {
    .credit:not(.open) {
      flex-wrap: nowrap;
    }

    .credit:not(.open) span {
      flex: 1;
      min-width: 0;
      overflow: hidden;
      white-space: nowrap;
      text-overflow: ellipsis;
    }

    a {
      white-space: nowrap;
    }

    button {
      display: block;
    }
  }
</style>
