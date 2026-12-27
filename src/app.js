import { normalise, trace } from './match.js'; import { EXAMPLES, SHOWN, BEST, poly, raster } from './examples.js'; import { Sky, suppliers } from './map.js';
const $ = id => document.getElementById(id), N = 200, SIZE = 400, board = $('board'), g = board.getContext('2d');
const KINDS = { building: ['Buildings', 'Building'], swimming_pool: ['Swimming pools', 'Swimming pool'], bunker: ['Golf bunkers', 'Golf bunker'], park: ['Parks', 'Park'], castle: ['Castles and forts', 'Castle or fort'] };
let strokes = [], example = null, given = null, wanted = '', shape = null, current = null, count = 0, job = 0, results = [], searched = null, address = '';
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
  if (given) shape = trace(raster(given, N), N, N);                       // an example, or a drawing from a shared link
  else if (!strokes.length) shape = null;
  else { const thin = ink(8), used = thin.reduce((a, b) => a + b, 0); shape = trace(thin, N, N); if (strokes.some(s => !closed(s)) && shape.area < used * 1.8) shape = trace(ink(44), N, N); }   // loose lines become thick strokes
  paint();
}
function paint() {
  const d = Math.min(devicePixelRatio || 1, 2), w = board.clientWidth; if (board.width !== Math.round(w * d)) board.width = board.height = Math.round(w * d);
  const css = getComputedStyle(document.documentElement), k = board.width / SIZE; g.setTransform(k, 0, 0, k, 0, 0); g.clearRect(0, 0, SIZE, SIZE); g.lineCap = g.lineJoin = 'round'; g.fillStyle = g.strokeStyle = css.getPropertyValue('--draw');
  if (!given) { g.globalAlpha = .3; g.lineWidth = 7; for (const s of strokes) { g.beginPath(); s.forEach(q => g.lineTo(...q)); if (closed(s)) { g.closePath(); g.fill(); } g.stroke(); } g.globalAlpha = 1; }   // pieces that aren't used stay visible, faded
  if (shape) { const p = shape.poly, m = p.length; g.beginPath(); for (let i = 0; i < m; i += 2) { let a = 0, b = 0; for (let j = -2; j <= 2; j++) { const q = p[(i + j + m) % m]; a += q[0]; b += q[1]; } g.lineTo((a / 5 + .5) * 2, (b / 5 + .5) * 2); } g.closePath(); g.globalAlpha = .9; g.fill(); g.globalAlpha = 1; }
  if (current) { g.lineWidth = 7; g.beginPath(); current.forEach(q => g.lineTo(...q)); g.stroke(); }
  const loose = shape?.pieces > 1 && !current; $('hint').textContent = loose ? 'Only the biggest piece is matched. Join the pieces to use them all' : 'Draw an outline and it fills in'; $('hint').hidden = !loose && !!(shape || current); $('undo').disabled = !strokes.length; $('undo').hidden = !!given; $('clear').disabled = !shape; $('find').disabled = !shape || !count;
}
const spot = e => { const r = board.getBoundingClientRect(); return [e.clientX, e.clientY].map((v, i) => Math.max(2, Math.min(SIZE - 2, (v - (i ? r.top : r.left)) / r.width * SIZE))); };
board.onpointerdown = e => { if (e.button) return; e.preventDefault(); board.setPointerCapture(e.pointerId); if (given) { example = given = null; strokes = []; shape = null; mark(); } current = [spot(e)]; paint(); };
board.onpointermove = e => { if (!current) return; const moves = e.getCoalescedEvents?.() ?? []; for (const v of moves.length ? moves : [e]) { const q = spot(v), l = current.at(-1); if (Math.hypot(q[0] - l[0], q[1] - l[1]) > 2) current.push(q); } paint(); };
board.onpointerup = board.onpointercancel = () => { if (!current) return; strokes.push(current); current = null; reshape(); };
$('undo').onclick = () => { strokes.pop(); reshape(); };
$('clear').onclick = () => { strokes = []; example = given = null; mark(); reshape(); };
const pick = name => { example = name; given = EXAMPLES[name]; strokes = []; mark(); reshape(); };
$('find').onclick = () => find();
suppliers().then(names => { if (names) $('sources').textContent = names; }).catch(() => {});
$('all').onclick = e => { const open = $('all').parentElement.classList.toggle('open'); e.target.setAttribute('aria-expanded', open); e.target.textContent = open ? 'Less' : 'More'; };
$('keep').onclick = () => { sky.keep = !sky.keep; $('keep').setAttribute('aria-pressed', sky.keep); sky.ask(); };
$('in').onclick = () => sky.zoom(1); $('out').onclick = () => sky.zoom(-1);

// ---- choices ----
const chosen = new Set(Object.keys(KINDS)), mark = () => { for (const b of $('examples').children) b.setAttribute('aria-pressed', b.title === example); };
for (const name of SHOWN) {
  const b = document.createElement('button'), p = trace(raster(EXAMPLES[name], 100), 100, 100).poly, m = p.length; b.title = name; b.setAttribute('aria-label', name); b.onclick = () => { pick(name); find(); };
  b.innerHTML = `<svg viewBox="4 4 92 92" aria-hidden="true"><path d="M${p.map((q, i) => [0, 1].map(k => ((q[k] * 2 + p[(i + 1) % m][k] + p.at(i - 1)[k]) / 4 + .5).toFixed(1)).join(' ')).join('L')}Z"/></svg>`; $('examples').append(b);
}
for (const [key, [many]] of Object.entries(KINDS)) {
  const b = document.createElement('button'), i = document.createElement('i'); b.style.setProperty('--c', `var(--${key})`); b.append(i, many); b.setAttribute('aria-pressed', 'true');
  b.onclick = () => { if (chosen.has(key) && chosen.size === 1) return; chosen.has(key) ? chosen.delete(key) : chosen.add(key); b.setAttribute('aria-pressed', chosen.has(key)); if (results.length && shape) find(false); }; $('types').append(b);
}
const choose = mask => { Object.keys(KINDS).forEach((k, i) => { mask >> i & 1 ? chosen.add(k) : chosen.delete(k); $('types').children[i].setAttribute('aria-pressed', chosen.has(k)); }); };

// ---- sharing ----
// A link holds the shape (an example's name, or a drawing as 96 points), the kinds of places searched and the place. It sits after the #, so it is never sent to the server.
const mask = () => Object.keys(KINDS).reduce((m, k, i) => m | chosen.has(k) << i, 0);
const pack = p => { const m = Math.max(...p.map(Math.abs)); return btoa(String.fromCharCode(...Array.from(p, v => Math.round(v / m * 127) + 128))).replaceAll('+', '-').replaceAll('/', '_'); };
function unpack(text) { try { const v = Array.from(atob(text.replaceAll('-', '+').replaceAll('_', '/')), c => 200 + (c.charCodeAt(0) - 128) * 1.2); return v.length === 192 ? poly(Array.from({ length: 96 }, (_, i) => [v[2 * i], v[2 * i + 1]])) : null; } catch { return null; } }
function open() {                           // show what the address asks for; false if it asks for nothing usable
  const q = new URLSearchParams(location.hash.slice(1)), name = q.get('shape'), drawn = q.get('drawing') && unpack(q.get('drawing')), at = q.get('place') ?? '';
  if (SHOWN.includes(name)) pick(name); else if (drawn) { example = null; given = drawn; strokes = []; mark(); reshape(); } else return false;
  choose(+q.get('in') & 31 || 31); wanted = /^(way|relation)\/\d{1,10}$/.test(at) ? at : ''; find(false); return true;
}
addEventListener('hashchange', () => count && open());
$('share').onclick = async () => {
  const b = $('share'), url = new URL(address, location.href).href, done = text => { b.textContent = text; setTimeout(() => b.textContent = 'Copy link', 2000); };
  if (navigator.share && matchMedia('(pointer: coarse)').matches) return navigator.share({ title: document.title, url }).catch(() => {});
  try { await navigator.clipboard.writeText(url); done('Link copied'); } catch { done('Copy it from the address bar'); }
};

// ---- finding ----
function find(jump = true) {
  if (!shape || !count) return;
  if (shape.area < N * N * .008) return say('Too small to match', 'Draw something bigger, or join the lines up.');
  say('Searching…', `Comparing ${count.toLocaleString()} outlines`); $('find').disabled = true;
  searched = { shape: example, poly: shape.poly, in: mask() }; $('tools').hidden = true;
  worker.postMessage({ id: ++job, wanted: wanted || BEST[example], poly: shape.poly, types: Object.keys(KINDS).flatMap((k, i) => chosen.has(k) ? [i] : []) }); if (jump && innerWidth <= 760) $('place').scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
}
const likeness = s => s < 14 ? 'Very close match' : s < 22 ? 'Good likeness' : 'A bit of a stretch';
function show(r) {
  const q = new URLSearchParams(searched.shape ? { shape: searched.shape } : { drawing: pack(normalise(searched.poly, 96).pts) }); q.set('in', searched.in); q.set('place', r.osm); address = `#${q.toString().replace('%2F', '/')}`; if (navigator.userActivation?.hasBeenActive ?? true) history.replaceState(null, '', address);     // leave the address plain until something is clicked
  $('tools').hidden = false; sky.show(r); const what = KINDS[r.type][1] + (r.place ? ` near ${r.place}` : ''), w = /^([a-z-]{2,12}):(.+)$/.exec(r.wiki); say(r.name || what, `${likeness(r.score)}. ${r.name ? `${what}. ` : ''}`);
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
  if (data.ready) { count = data.ready; if (open()) return; pick('Star'); return find(false); }
  if (data.id !== job) return; $('find').disabled = !shape; results = data.results.map(r => ({ ...r, drawing: data.drawing })); $('others').replaceChildren(...results.map(thumb)); $('more').hidden = !results.length;
  wanted = ''; results.length ? show(results[0]) : say('Nothing found', 'Try turning on more kinds of places.');
};
const recolour = choice => { $('theme').textContent = window.setTheme(choice) ? 'Light theme' : 'Dark theme'; paint(); };          // setTheme is in index.html, so that it runs first
$('theme').onclick = () => recolour(document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark');
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => recolour()); addEventListener('storage', () => recolour()); addEventListener('pageshow', e => e.persisted && recolour()); recolour();
new ResizeObserver(paint).observe(board);
