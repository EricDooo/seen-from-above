<script lang="ts">
  import { theme } from '../theme.svelte.ts'

  const label = $derived(theme.current === 'dark' ? 'Light theme' : 'Dark theme')
</script>

<button aria-label={label} title={label} onclick={() => theme.toggle()}>
  <svg viewBox="0 0 24 24" width="22" aria-hidden="true">
    {#if theme.current === 'dark'}
      <circle cx="12" cy="12" r="4.5" />
      <path d="M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M5 19l2-2M17 7l2-2" />
    {:else}
      <path d="M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5z" />
    {/if}
  </svg>
</button>

<style>
  button {
    display: grid;
    place-items: center;
    flex: none;
    width: 2.75rem;
    padding: 0;
    color: inherit;
    background: none;
  }

  svg {
    fill: none;
    stroke: currentColor;
    stroke-width: 2;
    stroke-linecap: round;
    stroke-linejoin: round;
  }
</style>
