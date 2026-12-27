// Checks the matcher on the example drawings: does the quick pass keep the true best, does a match look most like its own drawing, how fast is it?
import { readFileSync } from 'node:fs'; import assert from 'node:assert/strict'; import { gunzipSync } from 'node:zlib';
import { normalise, unpack, search, closeness, workspace, trace, TURNS } from '../src/match.js'; import { EXAMPLES, raster } from '../src/examples.js'; import { align, believable } from '../src/align.js';
const meta = JSON.parse(gunzipSync(readFileSync('data/names.bin'))), file = gunzipSync(readFileSync('data/shapes.bin')), data = unpack(file.buffer.slice(file.byteOffset, file.byteOffset + file.length), meta), all = data.types.map((_, i) => i);
const D = Object.entries(EXAMPLES).map(([name, f]) => { const t = trace(raster(f), 200, 200); return { name, ...normalise(t.poly, 96) }; });
const [part, parts] = (process.argv.find(v => v.startsWith('--part=')) ?? '--part=0/1').slice(7).split('/').map(Number), mineOnly = D.filter((_, i) => i % parts === part);   // --part=1/5 runs a fifth of the drawings
// a turned, resized copy of a stored outline must find itself, and the right turn
for (const i of part ? [] : [5, 4000, 9000]) { const q = Array.from({ length: data.points }, (_, j) => { const x = data.pts[(i * data.points + j) * 2], y = data.pts[(i * data.points + j) * 2 + 1]; return [300 + 3 * (x * .6 - y * .8), 100 + 3 * (x * .8 + y * .6)]; }), z = normalise(q, 96), r = search(z.pts, z.perimeter, data, all).results[0]; assert(r.i === i && Math.abs(Math.atan2(.8, .6) - r.turn) < .04, `copy of ${i} found ${r.i}, turned ${r.turn}`); }
// a star in a made-up photo, 9 pixels right and 6 up of where the map says, must be found; plain noise must be left alone
if (!part) { const S = 120, at = Array.from(D.find(d => d.name === 'Star').pts, v => 60 + v * 17), photo = seen => { let s = 7; const inside = (x, y) => { let c = false; for (let i = 0, j = at.length - 2; i < at.length; j = i, i += 2) if (at[i + 1] > y !== at[j + 1] > y && x < (at[j] - at[i]) * (y - at[i + 1]) / (at[j + 1] - at[i + 1]) + at[i]) c = !c; return c; };
  return { width: S, height: S, data: Uint8ClampedArray.from({ length: S * S * 4 }, (_, i) => { s = s * 16807 % 2147483647; const p = i >> 2; return 90 + s % 40 + (seen && inside(p % S - 9, (p / S | 0) + 6) ? 70 : 0); }) }; };
  const a = align(photo(true), at, 30), b = align(photo(false), at, 30); assert(Math.hypot(a.dx - 9, a.dy + 6) < 1.5 && believable(a, 8, 2), `star shifted ${a.dx}, ${a.dy}`); assert(!believable(b, 8, 2) || Math.hypot(b.dx, b.dy) < 2, 'noise moved the outline'); }
const only = search(D[0].pts, D[0].perimeter, data, [2]); assert(only.results.every(r => data.type[r.i] === 2), 'type filter'); assert.equal(trace(new Uint8Array(100), 10, 10), null);
assert.equal(trace(raster((x, y) => x > 50 && x < 350 && y > 50 && y < 350 && (x < 150 || x > 200)), 200, 200).pieces, 2);
let lost = 0, own = 0, ms = 0; const deep = process.argv.includes('--deep');
for (const d of mineOnly) {
  const t = performance.now(), r = search(d.pts, d.perimeter, data, all).results; ms += performance.now() - t; const b = r[0];
  const like = D.map(e => { const work = workspace(e.pts, data); let m = 1e9; for (let k = 0; k < TURNS; k += 1) m = Math.min(m, closeness(work, data, b.i, k * 2 * Math.PI / TURNS).score); return m; }), mine = like.indexOf(Math.min(...like)) === D.indexOf(d); own += mine; let note = '';
  if (deep) { const w = search(d.pts, d.perimeter, data, all, 12000).results[0]; if (w.score < b.score - .3) { lost++; note = ` missed a better one: ${w.score.toFixed(1)}`; } }
  console.log(`${d.name.padEnd(9)} gap ${b.score.toFixed(1).padStart(4)}%  ${data.types[data.type[b.i]].padEnd(13)} ${(data.names[data.name[b.i]] || '-').slice(0, 28).padEnd(28)} ${data.places[data.place[b.i]].padEnd(10)} ${mine ? 'own' : 'looks more like ' + D[like.indexOf(Math.min(...like))].name}${note}`);
}
console.log(`${data.count} outlines, ${(ms / mineOnly.length).toFixed(0)} ms a search, ${own}/${mineOnly.length} look most like their own drawing${deep ? `, quick pass lost the best ${lost} times` : ''}`);
if (process.argv.includes('--big')) { const f = Math.ceil(5e5 / data.count), big = { ...data, count: data.count * f }; for (const c of ['type', 'perimeter', 'reach', 'pts']) { const v = new data[c].constructor(data[c].length * f); for (let i = 0; i < f; i++) v.set(data[c], i * data[c].length); big[c] = v; } const t = performance.now(); search(D[0].pts, D[0].perimeter, big, all); console.log(`with ${big.count} outlines: ${(performance.now() - t).toFixed(0)} ms`); }
