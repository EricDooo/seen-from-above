import { trace } from './match.js'; import { EXAMPLES, raster } from './examples.js'; import { Sky, suppliers } from './map.js';
const $ = id => document.getElementById(id), N = 200, SIZE = 400, board = $('board'), g = board.getContext('2d');
const KINDS = { building: ['Buildings', 'Building'], swimming_pool: ['Swimming pools', 'Swimming pool'], bunker: ['Golf bunkers', 'Golf bunker'], park: ['Parks', 'Park'], castle: ['Castles and forts', 'Castle or fort'] };
let strokes = [], example = null, shape = null, current = null, count = 0, job = 0, results = [];
const sky = new Sky($('sky'), rot => $('north').firstElementChild.style.transform = `rotate(${rot}rad)`), worker = new Worker(new URL('./worker.js', import.meta.url), { type: 'module' });
const say = (title, detail = '') => { $('title').textContent = title; $('detail').textContent = detail; };

// ---- drawing ----
const closed = s => { let l = 0; for (let i = 1; i < s.length; i++) l += Math.hypot(s[i][0] - s[i - 1][0], s[i][1] - s[i - 1][1]); return l > 60 && Math.hypot(s[0][0] - s.at(-1)[0], s[0][1] - s.at(-1)[1]) < Math.max(30, l * .15); };
function ink(width) {                       // strokes as a 200 x 200 mask: closed ones filled in, open ones as lines of this width
  const c = new OffscreenCanvas(N, N), p = c.getContext('2d', { willReadFrequently: true }); p.scale(N / SIZE, N / SIZE); p.lineCap = p.lineJoin = 'round';
  for (const s of strokes) { const shut = closed(s); p.beginPath(); s.forEach(q => p.lineTo(...q)); if (s.length === 1) p.lineTo(s[0][0] + .1, s[0][1]); if (shut) { p.closePath(); p.fill(); } p.lineWidth = shut ? 6 : width; p.stroke(); }
  const px = p.getImageData(0, 0, N, N).data; return Uint8Array.from({ length: N * N }, (_, i) => px[4 * i + 3] > 127 ? 1 : 0);
}
function reshape() {
  if (example) shape = trace(raster(EXAMPLES[example], N), N, N);
  else if (!strokes.length) shape = null;
  else { const thin = ink(8), used = thin.reduce((a, b) => a + b, 0); shape = trace(thin, N, N); if (strokes.some(s => !closed(s)) && shape.area < used * 1.8) shape = trace(ink(44), N, N); }   // loose lines become thick strokes
  paint();
}
function paint() {
  const d = Math.min(devicePixelRatio || 1, 2), w = board.clientWidth; if (board.width !== Math.round(w * d)) board.width = board.height = Math.round(w * d);
  const css = getComputedStyle(document.documentElement), k = board.width / SIZE; g.setTransform(k, 0, 0, k, 0, 0); g.clearRect(0, 0, SIZE, SIZE); g.lineCap = g.lineJoin = 'round'; g.fillStyle = g.strokeStyle = css.getPropertyValue('--draw');
  if (!example) { g.globalAlpha = .3; g.lineWidth = 7; for (const s of strokes) { g.beginPath(); s.forEach(q => g.lineTo(...q)); if (closed(s)) { g.closePath(); g.fill(); } g.stroke(); } g.globalAlpha = 1; }   // pieces that aren't used stay visible, faded
  if (shape) { const p = shape.poly, m = p.length; g.beginPath(); for (let i = 0; i < m; i += 2) { let a = 0, b = 0; for (let j = -2; j <= 2; j++) { const q = p[(i + j + m) % m]; a += q[0]; b += q[1]; } g.lineTo((a / 5 + .5) * 2, (b / 5 + .5) * 2); } g.closePath(); g.globalAlpha = .9; g.fill(); g.globalAlpha = 1; }
  if (current) { g.lineWidth = 7; g.beginPath(); current.forEach(q => g.lineTo(...q)); g.stroke(); }
  const loose = shape?.pieces > 1 && !current; $('hint').textContent = loose ? 'Only the biggest piece is matched. Join the pieces to use them all' : 'Draw an outline and it fills in'; $('hint').hidden = !loose && !!(shape || current); $('undo').disabled = !strokes.length; $('clear').disabled = !shape; $('find').disabled = !shape || !count;
}
const spot = e => { const r = board.getBoundingClientRect(); return [e.clientX, e.clientY].map((v, i) => Math.max(2, Math.min(SIZE - 2, (v - (i ? r.top : r.left)) / r.width * SIZE))); };
board.onpointerdown = e => { if (e.button) return; e.preventDefault(); board.setPointerCapture(e.pointerId); if (example) { example = null; strokes = []; shape = null; mark(); } current = [spot(e)]; paint(); };
board.onpointermove = e => { if (!current) return; for (const v of e.getCoalescedEvents?.() ?? [e]) { const q = spot(v), l = current.at(-1); if (Math.hypot(q[0] - l[0], q[1] - l[1]) > 2) current.push(q); } paint(); };
board.onpointerup = board.onpointercancel = () => { if (!current) return; strokes.push(current); current = null; reshape(); };
$('undo').onclick = () => { strokes.pop(); reshape(); };
$('clear').onclick = () => { strokes = []; example = null; mark(); reshape(); };
$('find').onclick = () => find();
suppliers().then(names => { if (names) $('sources').textContent = names; }).catch(() => {});
$('all').onclick = e => { const open = $('all').parentElement.classList.toggle('open'); e.target.setAttribute('aria-expanded', open); e.target.textContent = open ? 'Less' : 'More'; };
$('in').onclick = () => sky.zoom(1); $('out').onclick = () => sky.zoom(-1);

// ---- choices ----
const chosen = new Set(Object.keys(KINDS)), mark = () => { for (const b of $('examples').children) b.setAttribute('aria-pressed', b.textContent === example); };
for (const name of ['Star', 'Heart', 'Moon', 'Cat', 'Duck', 'Guitar', 'Mushroom', 'Key', 'Sailboat', 'Plane']) { const b = document.createElement('button'); b.textContent = name; b.onclick = () => { example = name; strokes = []; mark(); reshape(); find(); }; $('examples').append(b); }
for (const [key, [many]] of Object.entries(KINDS)) {
  const b = document.createElement('button'), i = document.createElement('i'); b.style.setProperty('--c', `var(--${key})`); b.append(i, many); b.setAttribute('aria-pressed', 'true');
  b.onclick = () => { if (chosen.has(key) && chosen.size === 1) return; chosen.has(key) ? chosen.delete(key) : chosen.add(key); b.setAttribute('aria-pressed', chosen.has(key)); if (results.length && shape) find(false); }; $('types').append(b);
}

// ---- finding ----
function find(jump = true) {
  if (!shape || !count) return;
  if (shape.area < N * N * .008) return say('Too small to match', 'Draw something bigger, or join the lines up.');
  say('Searching…', `Comparing ${count.toLocaleString()} outlines`); $('find').disabled = true;
  worker.postMessage({ id: ++job, poly: shape.poly, types: Object.keys(KINDS).flatMap((k, i) => chosen.has(k) ? [i] : []) }); if (jump && innerWidth <= 760) $('place').scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
}
const likeness = s => s < 14 ? 'Very close match' : s < 22 ? 'Good likeness' : 'A bit of a stretch';
function show(r) {
  sky.show(r); const what = KINDS[r.type][1] + (r.place ? ` near ${r.place}` : ''), w = /^([a-z-]{2,12}):(.+)$/.exec(r.wiki); say(r.name || what, `${likeness(r.score)}. ${r.name ? `${what}. ` : ''}`);
  const link = (text, href) => { const a = document.createElement('a'); a.href = href; a.target = '_blank'; a.rel = 'noopener'; a.textContent = text; $('detail').append(a, ' '); };
  if (w) link('Read about it', `https://${w[1]}.wikipedia.org/wiki/${encodeURIComponent(w[2].replaceAll(' ', '_'))}`); link('See it on the map', `https://www.openstreetmap.org/${r.osm}`);
  [...$('others').children].forEach((b, i) => b.setAttribute('aria-current', results[i] === r));
}
function thumb(r) {
  const b = document.createElement('button'), kind = KINDS[r.type][1], c = Math.cos(r.turn), s = Math.sin(r.turn), q = []; let m = 0;
  for (let i = 0; i < r.pts.length; i += 2) { const x = r.pts[i] * c - r.pts[i + 1] * s, y = r.pts[i] * s + r.pts[i + 1] * c; q.push(`${x.toFixed(2)},${y.toFixed(2)}`); m = Math.max(m, Math.abs(x), Math.abs(y)); }
  b.style.setProperty('--c', `var(--${r.type})`); b.innerHTML = `<svg viewBox="${-m} ${-m} ${2 * m} ${2 * m}" aria-hidden="true"><polygon points="${q.join(' ')}"/></svg>`;
  const small = document.createElement('small'); small.textContent = r.place; const label = document.createElement('span'); label.textContent = r.name || kind; b.append(label, small); b.onclick = () => show(r); return b;
}
worker.onerror = () => say('Something went wrong', 'Reload the page to try again.');
worker.onmessage = ({ data }) => {
  if (data.error) return say("Couldn't load the outlines", 'Check your connection and reload.');
  if (data.loading) return say('Loading outlines…', `${data.loading}%`);
  if (data.ready) { count = data.ready; example = 'Star'; mark(); reshape(); return find(false); }
  if (data.id !== job) return; $('find').disabled = !shape; results = data.results; $('others').replaceChildren(...results.map(thumb)); $('more').hidden = !results.length;
  results.length ? show(results[0]) : say('Nothing found', 'Try turning on more kinds of places.');
};
new ResizeObserver(paint).observe(board); matchMedia('(prefers-color-scheme: dark)').addEventListener('change', paint);
