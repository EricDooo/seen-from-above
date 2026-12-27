<script lang="ts">
  // The drawing as a small stamp on the postcard.
  let { drawing }: { drawing: Float32Array } = $props()

  const shape = $derived.by(() => {
    const corners: string[] = []
    for (let i = 0; i < drawing.length; i += 2) {
      corners.push(`${drawing[i].toFixed(3)},${drawing[i + 1].toFixed(3)}`)
    }
    const reach = 1.2 * drawing.reduce((furthest, v) => Math.max(furthest, Math.abs(v)), 0.1)
    return { corners: corners.join(' '), frame: `${-reach} ${-reach} ${2 * reach} ${2 * reach}` }
  })
</script>

<div class="perforated">
  <svg viewBox={shape.frame} aria-hidden="true"><polygon points={shape.corners} /></svg>
</div>

<style>
  div {
    --hole: calc(var(--size) / 8);
    aspect-ratio: 1;
    padding: 8.5%;
    background: #fff;
  }

  svg {
    display: block;
    width: 100%;
    height: 100%;
    fill: #fff;
    background: var(--stamp);
  }
</style>
