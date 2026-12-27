<script lang="ts">
  import { suppliers } from '../satellite/suppliers.svelte.ts'

  let isOpen = $state(false)
</script>

<footer>
  <p id="terms" hidden={!isOpen}>
    Satellite photos: Powered by Esri. {suppliers.names}. They are for viewing here only: by using
    them you agree to follow
    <a href="https://www.esri.com/en-us/legal/requirements/arcgis-location-platform-agreement">
      Esri's terms
    </a>. Your drawing stays in your browser unless you share its link.
  </p>
  <a href="https://www.esri.com">Powered by Esri</a>
  <a href="https://www.openstreetmap.org/copyright">© OpenStreetMap</a>
  <button aria-expanded={isOpen} aria-controls="terms" onclick={() => (isOpen = !isOpen)}>
    {isOpen ? 'Less' : 'About the data'}
  </button>
</footer>

<style>
  footer {
    display: flex;
    flex-wrap: wrap;
    gap: 0 1rem;
    align-items: center;
    padding: 0 1.5rem;
    font-size: 12px;
  }

  p {
    flex-basis: 100%;
    max-width: 60rem;
    font-weight: 400;
  }

  button {
    min-height: 24px;
    padding: 0;
    color: inherit;
    background: none;
    border-radius: 0;
    text-decoration: underline;
    text-underline-offset: 0.2em;
  }

  button:hover:not(:disabled) {
    background: none;
  }

  @media (max-width: 860px) {
    footer {
      padding: 0.5rem 1rem 1rem;
    }
  }
</style>
