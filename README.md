# Seen from Above

Draw a stamp, and a postcard arrives from the real building, castle, swimming pool, golf bunker or park shaped like it, seen from above.

Lives at https://ericdoo.com/seenfromabove/. Made with SvelteKit and TypeScript.

## Develop

- `bun install`, then `bun run dev` and open http://localhost:8137
- Before publishing: `bun run test`, `bun run check` for the types and `bun run format` to tidy the code
- Try the built version: `bun run build`, then `bun run preview`
- Satellite photos: copy `.env.example` to `.env` and add an Esri key. Without one, an older address is used, for trying things out only
- Rebuild the outlines: `python tools/build_data.py %LOCALAPPDATA%\seen-from-above\raw` (needs numpy and OpenCV). That folder holds the big downloads, kept outside OneDrive on purpose

## Deploy

Push to `main`. GitHub Actions checks and tests it, builds it and copies `build/` to `~/infra/site/seenfromabove/` on the server, where Caddy (the `ericdoo-infra` repository) serves it behind Cloudflare. No server code or database.

It needs four repository secrets: `DEPLOY_SSH_KEY`, `DEPLOY_HOST`, `DEPLOY_USER` and `ESRI_KEY`. Until all four are set, the site is tested and built but not published. The Esri key ends up in the page, so its referrers in the Esri dashboard are limited to `https://ericdoo.com` and `https://www.ericdoo.com`. Changing them cancels the key: make a new one, update `ESRI_KEY` and publish again. Keys also expire after a year at most.

## How it works

Everything runs in the browser, and drawings are never sent anywhere. SvelteKit makes one plain page at build time, so there is no server code.

1. **Drawing** (`src/lib/drawing/`): the lines are filled in and traced to get one outline. The examples are in `examples.ts`.
2. **Search** (`src/lib/search/`): the 300,000 outlines are shared out over up to eight threads. `funnel.ts` is the place to start reading: a quick look at every outline (`quick-look.ts`), then closer and closer looks at fewer of them (`compare.ts`). A search takes about 0.15 seconds on a laptop. The page only talks to `search-client.ts`; everything else runs in workers, so the page never freezes.
3. **Satellite photo** (`src/lib/satellite/`): `map.ts` flies down to the place and outlines it. The map and the photo can be several metres apart, so `align.ts` shifts the outline onto the photo when the photo is clear enough.

The page is `src/routes/+page.svelte`, its parts are in `src/lib/components/`, and `finder.svelte.ts` holds what was searched for and found.

- **Postcards** (`src/lib/postcards/`): every place has one of eight designs, picked by its OpenStreetMap number so that it never changes. To add one, add a line to `designs.ts` and a block to `designs.css`.
- **Types of places** (`kinds.ts`): the same list is in `tools/build_data.py`, which decides from OpenStreetMap's labels which building is a church, a station and so on.
- **Wikipedia** (`wikipedia.ts`): articles are fetched only when someone clicks "Read about it", in English if there is one. They come from Wikipedia's service for reading apps, because it has announced a rule that would stop other sites from showing its normal pages in a frame.

- **Photo limit:** Esri allows a limited number of photo tiles a month, so `flight.ts` loads only what the frame shows, at every third zoom level on the way down, and the small postcards load theirs once they are scrolled into sight: about 40 tiles for each search on a laptop screen. A test checks the flight.
- **Shared links** hold the drawing after the `#`, which browsers don't send to the server. `sharing.ts` writes and reads them. Old links have to keep working.
- **Theme:** the choice is saved under the same name as on the rest of ericdoo.com, so they match.

## Data

Outlines and types are from OpenStreetMap contributors, under the Open Database License. Buildings with a Wikipedia page, castles, forts and golf bunkers are worldwide. Ordinary buildings (Rome, Las Vegas), pools (Phoenix) and parks (London, New York) are still small samples. The worldwide sets were downloaded on 2026-12-26 through QLever's OpenStreetMap service, and the labels that tell buildings apart (`labels.tsv.gz`) on 2026-12-27.

The site holds 300,000 of about 959,000 usable outlines. `raw/useful.txt.gz` lists the ones that came closest to 420 emoji, symbol and letter shapes; those are always kept, and the rest is filled up at random with rarer shapes likelier to stay.
