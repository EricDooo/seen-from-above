import { EXAMPLES } from '#lib/drawing/examples.ts'
import { silhouettePath } from '#lib/drawing/silhouette.ts'

/** Runs when the site is built, so that visitors' phones don't have to draw thirty little pictures themselves. */
export const load = () => ({
  silhouettes: EXAMPLES.map(({ name, region }) => ({ name, path: silhouettePath(region) })),
})
