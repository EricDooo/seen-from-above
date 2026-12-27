<script lang="ts">
  import { onMount } from 'svelte'
  import { photoSuppliers } from '../satellite/photos.ts'

  // Esri's terms require this strip: its own name, and the suppliers of the photos, on the photo itself.
  let suppliers = $state(
    'Source: Esri, Vantor, GeoEye, Earthstar Geographics, CNES/Airbus DS, USDA, USGS, AeroGRID, IGN, and the GIS User Community',
  )

  onMount(async () => {
    try {
      suppliers = (await photoSuppliers()) || suppliers
    } catch {
      // Keep the list above.
    }
  })
</script>

<p title={suppliers}>
  <a href="https://www.esri.com" target="_blank" rel="noopener">Powered by Esri</a>
  {suppliers}
</p>

<style>
  p {
    position: absolute;
    right: 0;
    bottom: 0;
    left: 0;
    z-index: 2;
    padding: 0 0.5rem;
    color: #fff;
    background: rgb(10 25 30 / 0.6);
    font:
      10px/16px 'Helvetica Neue',
      Helvetica,
      Arial,
      sans-serif;
    text-align: center;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
</style>
