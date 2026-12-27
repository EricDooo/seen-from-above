import type { TracedOutline } from './drawing/mask.ts'
import type { Point } from './geometry.ts'
import { ALL_KINDS, type Kind } from './kinds.ts'
import type { Place } from './search/places.ts'
import { SearchClient } from './search/search-client.ts'

/** What was searched for, for making a link to the result. */
interface Search {
  /** The name of an example, or the outline of a drawing. */
  drawing: string | Point[]
  kinds: Kind[]
}

/** Finds places that look like a drawing, and remembers what was found and which place is showing. */
export class Finder {
  /** Shown while there is no postcard. */
  message = $state.raw({ title: 'Loading outlines…', detail: '' })
  isSearching = $state(false)
  kinds = $state.raw<Kind[]>([...ALL_KINDS])

  /** The places found, best first. */
  places = $state.raw<Place[]>([])
  /** The one showing. It stays until the next search has an answer. */
  place = $state.raw<Place | null>(null)
  /** The drawing the places were compared with: x, y pairs, with an area of 1. */
  drawing = $state.raw<Float32Array>(new Float32Array())
  /** The search that `places` came from. */
  lastSearch = $state.raw<Search | null>(null)

  private search = $state.raw<SearchClient | null>(null)
  readonly isReady = $derived(this.search !== null)

  /** Loads the outlines. Browser only. Returns whether it worked. */
  async load(): Promise<boolean> {
    try {
      this.search = await SearchClient.load((percent) =>
        this.say('Loading outlines…', `${percent}%`),
      )
      return true
    } catch (error) {
      console.error(error)
      this.say("Couldn't load the outlines", 'Check your connection and reload.')
      return false
    }
  }

  stop() {
    this.search?.stop()
  }

  /** `name` is the example that was drawn, if it was one. `askedFor` is the id of a place to show first. */
  async find({ polygon }: TracedOutline, name: string | null, askedFor: string | null) {
    if (!this.search) return
    const kinds = [...this.kinds]
    this.isSearching = true

    try {
      const found = await this.search.find(polygon, kinds, askedFor)
      if (!found) return // a newer search has taken over
      this.isSearching = false
      this.drawing = found.drawing
      this.places = found.places
      this.lastSearch = { drawing: name ?? polygon, kinds }
      if (found.places.length) this.select(found.places[0])
      else this.say('Nothing found', 'Try more types of places.')
    } catch (error) {
      console.error(error)
      this.isSearching = false
      this.say('Something went wrong', 'Reload the page to try again.')
    }
  }

  /** Shows a message in place of a postcard. */
  say(title: string, detail: string) {
    this.place = null
    this.message = { title, detail }
  }

  /** Shows one of the places found. A copy, so that picking the same one again flies there again. */
  select(place: Place) {
    this.place = { ...place }
  }

  readonly hasAllKinds = $derived(this.kinds.length === ALL_KINDS.length)

  /** Picks a kind, or drops it again. The first one picked replaces "all", and without any it is all again. */
  toggleKind(kind: Kind) {
    if (this.hasAllKinds) this.kinds = [kind]
    else if (!this.kinds.includes(kind)) this.kinds = [...this.kinds, kind]
    else if (this.kinds.length > 1) this.kinds = this.kinds.filter((k) => k !== kind)
    else this.chooseAllKinds()
  }

  chooseAllKinds() {
    this.kinds = [...ALL_KINDS]
  }
}
