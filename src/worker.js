// Runs the search away from the page so drawing never stutters.
import { normalise, unpack, search } from './match.js';
import shapesUrl from '../data/shapes.bin?url';
import namesUrl from '../data/names.bin?url';
async function load(url) {                 // like fetch, but reports how far along it is
  const r = await fetch(url), size = +r.headers.get('content-length'), parts = [], reader = r.body.getReader(); if (!r.ok) throw Error(r.status);
  for (let got = 0, said = 0; ;) { const { done, value } = await reader.read(); if (done) break; parts.push(value); got += value.length; const now = size && Math.min(99, Math.floor(got / size * 100)); if (now >= said + 5) postMessage({ loading: said = now }); }
  return new Blob(parts);
}
const unzip = blob => new Response(blob.stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
const ready = Promise.all([fetch(namesUrl).then(r => r.blob()).then(unzip).then(b => JSON.parse(new TextDecoder().decode(b))), load(shapesUrl).then(unzip)]).then(([meta, bin]) => unpack(bin, meta));
ready.then(d => postMessage({ ready: d.count }), e => postMessage({ error: String(e) }));
onmessage = async ({ data: { id, poly, types, wanted } }) => {
  const d = await ready, shape = normalise(poly, 96), { looked, results } = search(shape.pts, shape.perimeter, d, types), k = d.points;
  const describe = r => ({ ...r, type: d.types[d.type[r.i]], name: d.names[d.name[r.i]], wiki: d.wikis[d.wiki[r.i]], place: d.places[d.place[r.i]], osm: `${d.id[r.i] < 0 ? 'relation' : 'way'}/${Math.abs(d.id[r.i])}`, lon: d.lon[r.i] / 1e7, lat: d.lat[r.i] / 1e7, size: d.size[r.i], pts: Array.from(d.pts.subarray(r.i * k * 2, (r.i + 1) * k * 2), v => v * d.reach[r.i] / 127) });
  const list = results.slice(0, 80), lead = list[0], firsts = types.map(t => list.find(r => d.type[r.i] === t)).filter(r => r && r !== lead), rest = list.filter(r => r !== lead && !firsts.includes(r));
  const [kind, number] = (wanted ?? '').split('/'), asked = number && results.find(r => d.id[r.i] === (kind === 'way' ? +number : -number));     // a place that was asked for goes first
  const shown = [asked, lead, ...firsts, ...rest].filter((r, i, all) => r && all.indexOf(r) === i).slice(0, 13);                                      // then the closest, then the closest of each other type
  postMessage({ id, looked, drawing: shape.pts, results: shown.map(describe) });
};
