<script lang="ts">
  import { onMount } from 'svelte'
  import { photoSuppliers } from '../satellite/photos.ts'

  // Esri's terms require this strip: its own name, and the suppliers of the photos, on the photo itself.
  let suppliers = $state(
    'Source: Esri, Vantor, GeoEye, Earthstar Geographics, CNES/Airbus DS, USDA, USGS, AeroGRID, IGN, and the GIS User Community',
  )
  let isOpen = $state(false)

  onMount(async () => {
    try {
      suppliers = (await photoSuppliers()) || suppliers
    } catch {
      // Keep the list above.
    }
  })
</script>

<footer class:open={isOpen}>
  <a href="https://www.esri.com">Powered by Esri</a>
  <span class="suppliers">{suppliers}</span>
  <button aria-expanded={isOpen} aria-controls="terms" onclick={() => (isOpen = !isOpen)}>
    {isOpen ? 'Less' : 'About the data'}
  </button>
  <p id="terms" hidden={!isOpen}>
    The satellite photos are for viewing here only: by using them you agree to follow
    <a href="https://www.esri.com/en-us/legal/requirements/arcgis-location-platform-agreement">
      Esri's terms
    </a>. Your drawing stays in your browser unless you share its link.
  </p>
  <a class="osm" href="https://www.openstreetmap.org/copyright">© OpenStreetMap</a>
</footer>

<style>
  footer {
    position: absolute;
    right: 0;
    bottom: 0;
    left: 0;
    z-index: 2;
    display: flex;
    flex-wrap: wrap;
    gap: 0 0.75rem;
    min-height: var(--strip);
    padding: 0.2rem 1.5rem;
    color: var(--on-photo-soft);
    background: rgb(11 18 32 / 0.8);
    font:
      12px/1.5 'Helvetica Neue',
      Helvetica,
      Arial,
      sans-serif;
  }

  footer:not(.open) {
    flex-wrap: nowrap;
  }

  a,
  button {
    white-space: nowrap;
  }

  footer:not(.open) .suppliers {
    flex: 0 1 auto;
    min-width: 0;
    overflow: hidden;
    white-space: nowrap;
    text-overflow: ellipsis;
  }

  .osm {
    order: 1;
    margin-left: auto;
  }

  button {
    order: 2;
    min-height: 24px;
    margin: -3px 0;
    padding: 0;
    color: inherit;
    background: none;
    border-radius: 0;
    text-decoration: underline;
    text-underline-offset: 0.2em;
  }

  button:hover:not(:disabled) {
    color: var(--on-photo);
    background: none;
  }

  p {
    order: 3;
    flex-basis: 100%;
    margin: 0;
  }

  p a {
    white-space: normal;
  }

  @media (max-width: 760px) {
    footer {
      gap: 0 0.5rem;
      padding: 0.2rem 1rem;
      font-size: 11px;
    }
  }
</style>
