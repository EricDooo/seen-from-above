<script lang="ts">
  import { onMount } from 'svelte'
  import { theme } from '../theme.svelte.ts'
  import { articleAddress, fetchArticle, prepareArticle, readArticleName } from '../wikipedia.ts'

  interface Props {
    /** The article as OpenStreetMap names it, such as `fr:Tour Eiffel`. Empty if the place has none. */
    name: string
    onclose: () => void
  }
  let { name, onclose }: Props = $props()

  const asked = $derived(readArticleName(name))
  const answer = $derived(asked && fetchArticle(asked))

  const languageName = (code: string) => {
    try {
      return new Intl.DisplayNames('en', { type: 'language' }).of(code)
    } catch {
      return code // not a language the browser knows
    }
  }

  let closeButton: HTMLButtonElement
  onMount(() => {
    const before = document.activeElement as HTMLElement | null
    closeButton.focus({ preventScroll: true })
    return () => before?.focus({ preventScroll: true })
  })
</script>

<svelte:window onkeydown={({ key }) => key === 'Escape' && onclose()} />

<aside aria-label="Wikipedia">
  <header>
    <h2>Wikipedia</h2>
    <button bind:this={closeButton} aria-label="Close" title="Close" onclick={onclose}>
      <svg viewBox="0 0 16 16" width="16" aria-hidden="true"><path d="M2 2l12 12M14 2L2 14" /></svg>
    </button>
  </header>

  {#await answer}
    <p class="message">Fetching the article…</p>
  {:then found}
    {#if found}
      {@const { article, html } = found}
      <iframe
        title="Wikipedia article: {article.title}"
        sandbox="allow-scripts allow-popups allow-popups-to-escape-sandbox"
        srcdoc={prepareArticle(html, article, theme.current === 'dark')}
      ></iframe>
      <p class="source">
        {#if article.language !== 'en'}Only in {languageName(article.language)}.{/if}
        <a href={articleAddress(article)} target="_blank" rel="noopener">Open on Wikipedia</a>
        <a href="https://creativecommons.org/licenses/by-sa/4.0/" target="_blank" rel="noopener">
          CC BY-SA 4.0
        </a>
      </p>
    {:else}
      <p class="message">There is no Wikipedia article about this place.</p>
    {/if}
  {:catch}
    <p class="message">
      The article didn't arrive.
      {#if asked}
        <a href={articleAddress(asked)} target="_blank" rel="noopener">Read it on Wikipedia</a>
      {/if}
    </p>
  {/await}
</aside>

<style>
  aside {
    display: flex;
    flex-direction: column;
    min-height: 0;
    color: var(--on-page);
    background: var(--page);
    box-shadow: 0 0 24px rgb(0 20 24 / 0.4);
  }

  header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 0.4rem 0.5rem 0.4rem 1rem;
    border-bottom: 1px solid color-mix(in srgb, var(--on-page) 18%, transparent);
  }

  h2 {
    font-size: 1rem;
  }

  button {
    display: grid;
    place-items: center;
    width: 2.75rem;
    min-height: 2.75rem;
    padding: 0;
    color: inherit;
    background: none;
  }

  svg {
    fill: none;
    stroke: currentColor;
    stroke-width: 2.5;
    stroke-linecap: round;
  }

  iframe {
    flex: 1;
    width: 100%;
    min-height: 0;
    background: var(--page);
    border: 0;
  }

  .message {
    padding: 1.5rem 1rem;
  }

  .source {
    display: flex;
    flex-wrap: wrap;
    gap: 0 1rem;
    padding: 0.5rem 1rem;
    border-top: 1px solid color-mix(in srgb, var(--on-page) 18%, transparent);
    font-size: 0.85rem;
  }
</style>
