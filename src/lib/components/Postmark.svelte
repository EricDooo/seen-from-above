<script lang="ts">
  import type { Place } from '../search/places.ts'

  let { place }: { place: Place } = $props()

  const degrees = (value: number, positive: string, negative: string) =>
    `${Math.abs(value).toFixed(2)}° ${value < 0 ? negative : positive}`
</script>

<svg viewBox="0 0 210 120" aria-hidden="true">
  <circle cx="60" cy="60" r="56" />
  <circle cx="60" cy="60" r="37" />
  <path id="ring" d="M60 105a45 45 0 1 1 .1 0" stroke="none" />
  <text>
    <textPath href="#ring" startOffset="4%" textLength="262">
      SEEN FROM ABOVE · BY SATELLITE MAIL ·
    </textPath>
  </text>
  <text class="where" x="60" y="57">{degrees(place.latitude, 'N', 'S')}</text>
  <text class="where" x="60" y="72">{degrees(place.longitude, 'E', 'W')}</text>
  {#each [28, 49, 71, 92] as y (y)}
    <path d="M{118 - Math.abs(y - 60) / 3} {y}q12-9 24 0t24 0 24 0 24 0" />
  {/each}
</svg>

<style>
  svg {
    display: block;
    fill: none;
    stroke: currentColor;
    stroke-width: 2.5;
  }

  text {
    fill: currentColor;
    stroke: none;
    font:
      700 11px Arial,
      sans-serif;
  }

  .where {
    font-size: 12px;
    text-anchor: middle;
  }
</style>
