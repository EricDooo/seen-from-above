<script lang="ts">
  import { onMount } from 'svelte'
  import { suppliers } from '../satellite/suppliers.svelte.ts'

  // Esri's terms require this strip on the photo itself. Where it doesn't fit, AboutData has the full list.
  onMount(() => void suppliers.refresh())
</script>

<p title={suppliers.names}>
  <a href="https://www.esri.com" target="_blank" rel="noopener">Powered by Esri</a>
  {suppliers.names}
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
