<script lang="ts">
  let { link }: { link: string } = $props()

  const LABEL = 'Copy link'
  let label = $state(LABEL)

  async function share() {
    const url = new URL(link, location.href).href

    const isPhone = matchMedia('(pointer: coarse)').matches
    if (isPhone && navigator.share) {
      await navigator.share({ title: document.title, url }).catch(() => {}) // closed without sharing
      return
    }
    try {
      await navigator.clipboard.writeText(url)
      label = 'Link copied'
    } catch {
      label = 'Copy it from the address bar'
    }
    setTimeout(() => (label = LABEL), 2000)
  }
</script>

<button onclick={share}>{label}</button>
