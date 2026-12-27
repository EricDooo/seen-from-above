# Seen from Above

Draw something and find the real building, castle, swimming pool, golf bunker or park shaped like it, seen from above.

Lives at https://ericdoo.com/seenfromabove/ once deployed.

## Develop

- `bun install`, then `bun run dev` and open http://localhost:8137
- Test the matching: `bun run test` (add `--deep` for the slower, thorough check)
- Try the built version: `bun run build`, then `bun run preview`
- Satellite photos: copy `.env.example` to `.env` and add an Esri key. Without one, an older address is used, for trying things out only
- Rebuild the outlines: `python tools/build_data.py %LOCALAPPDATA%\seen-from-above\raw` (needs numpy and OpenCV). That folder holds the big downloads, kept outside OneDrive on purpose

## Deploy

Push to `main`. GitHub Actions tests it, builds it with Vite and copies `dist/` to `~/infra/site/seenfromabove/` on the server, where Caddy (the `ericdoo-infra` repository) serves it behind Cloudflare. No server code or database.

It needs four repository secrets: `DEPLOY_SSH_KEY`, `DEPLOY_HOST`, `DEPLOY_USER` and `ESRI_KEY`. Until all four are set, the site is tested and built but not published. The Esri key ends up in the page, so its referrers in the Esri dashboard are limited to `https://ericdoo.com` and `https://www.ericdoo.com`. Changing them cancels the key: make a new one, update `ESRI_KEY` and publish again. Keys also expire after a year at most.

## How it works

Everything runs in the browser; drawings are never sent anywhere. A shared link holds the drawing after the `#`, which browsers don't send to the server. The map and the satellite photo can be several metres apart, so `src/align.js` shifts the outline onto the photo when the photo is clear enough. Photos have a monthly limit, so `src/map.js` loads only what the frame shows, at every other zoom level on the way down: about 60 tiles for each place on a laptop screen. The satellite pictures come from Esri's servers.

## Data

Outlines are from OpenStreetMap contributors, under the Open Database License. Buildings with a Wikipedia page, castles, forts and golf bunkers are worldwide. Ordinary buildings (Rome, Las Vegas), pools (Phoenix) and parks (London, New York) are still small samples. The worldwide sets were downloaded on 2026-12-26 through QLever's OpenStreetMap service.

The site holds 300,000 of about 959,000 usable outlines. `raw/useful.txt.gz` lists the ones that came closest to 420 emoji, symbol and letter shapes; those are always kept, and the rest is filled up at random with rarer shapes likelier to stay.
