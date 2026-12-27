<script module lang="ts">
  import { PhotoStore } from '../satellite/photos.ts'

  // All small photos share what has been loaded, so going back to a search doesn't load anything again.
  const repaints = new Set<() => void>()
  const photos = new PhotoStore(() => repaints.forEach((repaint) => repaint()))
</script>

<script lang="ts">
  import { onMount } from 'svelte'
  import { furthestReach } from '../geometry.ts'
  import { lineUpWithPhoto } from '../satellite/line-up.ts'
  import { paintOutline, paintPhotos, startPainting } from '../satellite/paint.ts'
  import { mapPosition, SHARPEST_LEVEL, tilesInView, zoomForScale } from '../satellite/view.ts'
  import type { Place } from '../search/places.ts'

  let { place }: { place: Place } = $props()

  /** How far the place reaches from its middle, as a share of the height. */
  const FILLS = 0.38
  const CLOSEST_ZOOM = 21

  let canvas: HTMLCanvasElement
  let frame = $state.raw({ width: 0, height: 0 })
  /** Photos are only loaded for what has been scrolled into sight. */
  let isSeen = $state(false)

  const onMap = $derived(mapPosition(place.longitude, place.latitude))
  let position = $derived(onMap)
  const zoom = $derived.by(() => {
    const metres = furthestReach(place.points) * place.size
    const closest = zoomForScale(place.latitude, (Math.max(40, frame.height) * FILLS) / metres)
    return Math.min(CLOSEST_ZOOM, closest)
  })
  /** One level less sharp than it could be: that takes far fewer photos. */
  const level = $derived(Math.max(1, Math.min(SHARPEST_LEVEL, Math.round(zoom) - 1)))
  const view = $derived({ x: position[0], y: position[1], zoom, turn: place.fit.turn })

  $effect(() => {
    if (!isSeen) return
    let isOutdated = false
    lineUpWithPhoto(place, onMap, level, photos).then((better) => {
      if (better && !isOutdated) position = better
    })
    return () => (isOutdated = true)
  })
  $effect(() => {
    if (isSeen) {
      for (const tile of tilesInView(view, level, frame.width, frame.height)) photos.load(tile)
    }
    paint()
  })

  function paint() {
    if (!frame.width) return
    const context = canvas.getContext('2d')!
    const sharpness = Math.min(devicePixelRatio || 1, 2)
    canvas.width = frame.width * sharpness
    canvas.height = frame.height * sharpness
    startPainting(context, frame, sharpness)
    context.rotate(view.turn)
    paintPhotos(context, frame, view, photos, null)
    paintOutline(context, view, place, position, 1)
  }

  onMount(() => {
    const resizing = new ResizeObserver(() => {
      frame = { width: canvas.clientWidth, height: canvas.clientHeight }
    })
    const scrolling = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting && frame.width) isSeen = true
    })
    resizing.observe(canvas)
    scrolling.observe(canvas)
    repaints.add(paint)
    return () => {
      resizing.disconnect()
      scrolling.disconnect()
      repaints.delete(paint)
    }
  })
</script>

<canvas bind:this={canvas} aria-hidden="true"></canvas>

<style>
  canvas {
    display: block;
    width: 100%;
    height: 100%;
  }
</style>
