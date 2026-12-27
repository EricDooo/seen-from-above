import { maskFromRegion, traceOutline } from './mask.ts'
import type { Region } from './region.ts'

/** Silhouettes are drawn on a picture this many units across. */
export const SILHOUETTE_SIZE = 100

/** A region as a path for an SVG, with the jags of the pixels smoothed out. */
export function silhouettePath(region: Region): string {
  const outline = traceOutline(maskFromRegion(region, SILHOUETTE_SIZE))
  if (!outline) return ''
  const { polygon } = outline
  const corners = polygon.flatMap(([x, y], i) => {
    if (i % 2) return [] // half of them is plenty at this size
    const [previousX, previousY] = polygon[(i + polygon.length - 1) % polygon.length]
    const [nextX, nextY] = polygon[(i + 1) % polygon.length]
    const smoothX = (previousX + 2 * x + nextX) / 4 + 0.5
    const smoothY = (previousY + 2 * y + nextY) / 4 + 0.5
    return `${smoothX.toFixed(1)} ${smoothY.toFixed(1)}`
  })
  return `M${corners.join('L')}Z`
}
