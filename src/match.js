// Finds the real outlines closest to a drawing. No page code in here, so it also runs in the tests.
export const TURNS = 36, GRID = 128;

// Evenly spaced points round a closed outline, centred and scaled to area 1. Returns { pts, perimeter } or null.
export function normalise(poly, k) {
  let a = 0, cx = 0, cy = 0; const n = poly.length;
  for (let i = 0; i < n; i++) { const [x, y] = poly[i], [u, v] = poly[(i + 1) % n], c = x * v - u * y; a += c; cx += (x + u) * c; cy += (y + v) * c; }
  if (Math.abs(a) < 1e-9) return null;
  cx /= 3 * a; cy /= 3 * a; const s = Math.sqrt(Math.abs(a) / 2), len = [0];
  for (let i = 0; i < n; i++) len.push(len[i] + Math.hypot(poly[(i + 1) % n][0] - poly[i][0], poly[(i + 1) % n][1] - poly[i][1]));
  const pts = new Float32Array(k * 2);
  for (let i = 0, j = 0; i < k; i++) {
    const t = len[n] * i / k; while (len[j + 1] < t) j++;
    const f = (t - len[j]) / (len[j + 1] - len[j] || 1), p = poly[j], q = poly[(j + 1) % n];
    pts[2 * i] = (p[0] + (q[0] - p[0]) * f - cx) / s; pts[2 * i + 1] = (p[1] + (q[1] - p[1]) * f - cy) / s;
  }
  return { pts, perimeter: len[n] / s };
}

// Splits the (unzipped) data file into columns and rebuilds the points, which are stored as changes of direction because that zips far smaller.
export function unpack(buffer, meta) {
  const n = meta.count, k = meta.points; let o = 0; const col = (T, m = 1) => { const c = new T(buffer, o, n * m); o += c.byteLength; return c; };
  const d = { ...meta, id: col(Int32Array), lon: col(Int32Array), lat: col(Int32Array), size: col(Float32Array), name: col(Uint32Array), wiki: col(Uint32Array), place: col(Uint16Array), type: col(Uint8Array) }, raw = col(Uint8Array, k * 2);
  const pts = d.pts = new Int8Array(n * k * 2), reach = d.reach = new Float32Array(n), perimeter = d.perimeter = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const at = i * k * 2; let x = 0, y = 0, u = 0, v = 0, area = 0, len = 0;
    for (let j = 0; j < k; j++) { u = u + raw[n * j + i] << 24 >> 24; v = v + raw[n * (k + j) + i] << 24 >> 24; x = x + u << 24 >> 24; y = y + v << 24 >> 24; pts[at + 2 * j] = x; pts[at + 2 * j + 1] = y; }
    for (let j = 0, a = x, b = y; j < k; j++) { const p = pts[at + 2 * j], q = pts[at + 2 * j + 1]; area += a * q - p * b; len += Math.hypot(p - a, q - b); a = p; b = q; }
    const s = Math.sqrt(Math.abs(area) / 2) || 1; reach[i] = 127 / s; perimeter[i] = len / s;           // outlines have area 1
  }
  return d;
}

// Which way the edge runs at each point, always going round the same way. Returns unit vectors.
export function directions(p, t = new Float32Array(p.length)) {
  const n = p.length / 2; let a = 0; for (let i = 0, j = n - 1; i < n; j = i++) a += p[2 * j] * p[2 * i + 1] - p[2 * i] * p[2 * j + 1];
  for (let i = 0, g = Math.sign(a) || 1; i < n; i++) { const b = (i + 2) % n, c = (i + n - 2) % n, x = p[2 * b] - p[2 * c], y = p[2 * b + 1] - p[2 * c + 1], l = g * (Math.hypot(x, y) || 1); t[2 * i] = x / l; t[2 * i + 1] = y / l; }
  return t;
}

// How different two outlines look: average gap plus half the gap at the worst tenth, as a % of the shape's size. Lower is closer.
// Points only pair up cheaply if their edges run the same way; TURN sets how much a wrong direction costs. Chosen by comparing results without knowing which setting made them.
const TURN = .35;
function gap({ p: a, t: ta, near, far }, b, tb) {
  const n = a.length / 2, m = b.length / 2; near.fill(1e9);
  for (let i = 0; i < n; i++) {
    let best = 1e9; const x = a[2 * i], y = a[2 * i + 1], u = ta[2 * i], v = ta[2 * i + 1];
    for (let j = 0; j < m; j++) { const p = x - b[2 * j], q = y - b[2 * j + 1], d = p * p + q * q + TURN * (1 - u * tb[2 * j] - v * tb[2 * j + 1]); if (d < best) best = d; if (d < near[j]) near[j] = d; }
    far[i] = best;
  }
  const part = v => { v.sort(); const w = Math.max(1, v.length / 10 | 0); let t = 0, z = 0; for (const x of v) t += Math.sqrt(x); for (let i = v.length - w; i < v.length; i++) z += Math.sqrt(v[i]); return t / v.length + z / w / 2; };
  return (part(far) + part(near)) * 50;
}

// How close outline i is to the drawing when turned, resized and nudged.
function fit(work, data, i, turn, scale, dx, dy) {
  const k = data.points, p = work.p, u = data.reach[i] / 127, c = Math.cos(turn) * scale * u, s = Math.sin(turn) * scale * u;
  for (let j = 0; j < k; j++) { const x = data.pts[(i * k + j) * 2], y = data.pts[(i * k + j) * 2 + 1]; p[4 * j] = x * c - y * s + dx; p[4 * j + 1] = x * s + y * c + dy; }
  for (let j = 0; j < k; j++) { const n = (j + 1) % k; p[4 * j + 2] = (p[4 * j] + p[4 * n]) / 2; p[4 * j + 3] = (p[4 * j + 1] + p[4 * n + 1]) / 2; }   // halfway points: finer without a bigger file
  directions(p, work.t); return { i, turn, scale, dx, dy, score: gap(work, work.drawing, work.along) };
}
export const workspace = (drawing, data) => ({ drawing, along: directions(drawing), p: new Float32Array(data.points * 4), t: new Float32Array(data.points * 4), far: new Float32Array(data.points * 2), near: new Float32Array(drawing.length / 2) });

export function closeness(work, data, i, turn) {
  let best = { score: 1e9 };
  for (const a of [-.09, 0, .09]) for (const scale of [.92, 1, 1.08]) { const r = fit(work, data, i, turn + a, scale, 0, 0); if (r.score < best.score) best = r; }
  return best;
}

// Fine-tunes a promising match: tries small changes, keeps what helps, then tries smaller ones.
function refine(work, data, best) {
  for (let step = 1; step > .1; step /= 2) for (let better = true, n = 0; better && n < 6; n++) {
    better = false;
    for (const [a, b, c, d] of [[.05, 0, 0, 0], [-.05, 0, 0, 0], [0, .05, 0, 0], [0, -.05, 0, 0], [0, 0, .05, 0], [0, 0, -.05, 0], [0, 0, 0, .05], [0, 0, 0, -.05]]) {
      const r = fit(work, data, best.i, best.turn + a * step, best.scale * (1 + b * step), best.dx + c * step, best.dy + d * step);
      if (r.score < best.score - 1e-4) { best = r; better = true; }
    }
  }
  return best;
}

// types: which landmark types to search. Two passes: a quick look at everything, then a careful look at the most promising.
export function search(drawing, perimeter, data, types, careful = 1500, weight = .1) {
  const { count: n, points: k, reach, pts, type } = data, WIDE = 3.2, cell = 2 * WIDE / GRID, near = new Float32Array(TURNS * GRID * GRID), m = drawing.length / 2;
  for (let r = 0; r < TURNS; r++) {
    const c = Math.cos(-r * 2 * Math.PI / TURNS), s = Math.sin(-r * 2 * Math.PI / TURNS), q = new Float32Array(m * 2);
    for (let j = 0; j < m; j++) { q[2 * j] = drawing[2 * j] * c - drawing[2 * j + 1] * s; q[2 * j + 1] = drawing[2 * j] * s + drawing[2 * j + 1] * c; }
    for (let y = 0, o = r * GRID * GRID; y < GRID; y++) for (let x = 0; x < GRID; x++, o++) {
      const u = (x + .5) * cell - WIDE, v = (y + .5) * cell - WIDE; let b = 1e9;
      for (let j = 0; j < m; j++) { const e = u - q[2 * j], f = v - q[2 * j + 1], d = e * e + f * f; if (d < b) b = d; }
      near[o] = Math.sqrt(b);
    }
  }
  const step = 3, at = new Int32Array(Math.ceil(k / step)), quick = new Float32Array(n).fill(1e9), turn = new Uint8Array(n), want = data.types.map((_, t) => types.includes(t)); let looked = 0;
  for (let i = 0; i < n; i++) {
    if (!want[type[i]]) continue; looked++;
    const f = reach[i] / 127 / cell, h = GRID / 2;
    for (let j = 0, z = 0, o = i * k * 2; j < k; j += step, z++) at[z] = (pts[o + 2 * j + 1] * f + h | 0) * GRID + (pts[o + 2 * j] * f + h | 0);
    let best = 1e9, br = 0;
    for (let r = 0, base = 0; r < TURNS; r++, base += GRID * GRID) { let t = 0; for (let z = 0; z < at.length; z++) t += near[base + at[z]]; if (t < best) { best = t; br = r; } }
    quick[i] = best / at.length + weight * Math.abs(Math.log(data.perimeter[i] / perimeter)); turn[i] = br;
  }
  const cut = Float32Array.from(quick).sort()[Math.min(careful, n) - 1], out = [], work = workspace(drawing, data);
  for (let i = 0; i < n && out.length < careful; i++) if (quick[i] <= cut && quick[i] < 1e9) out.push(closeness(work, data, i, turn[i] * 2 * Math.PI / TURNS));
  const byScore = (a, b) => a.score - b.score, top = out.sort(byScore).splice(0, 80).map(r => refine(work, data, r)).sort(byScore);
  return { looked, results: [...top, ...out] };
}

// Outline of the biggest solid blob in a w*h mask (1 = ink). Enclosed holes are filled in.
export function trace(mask, w, h) {
  const out = new Uint8Array(w * h), stack = [];
  const flood = (start, ok, mark) => { let c = 0; stack.push(start); while (stack.length) { const p = stack.pop(); if (!ok(p)) continue; mark(p); c++; const x = p % w; if (x) stack.push(p - 1); if (x < w - 1) stack.push(p + 1); if (p >= w) stack.push(p - w); if (p < w * h - w) stack.push(p + w); } return c; };
  for (let i = 0; i < w * h; i++) { const x = i % w; if (x && x < w - 1 && i >= w && i < w * h - w) continue; flood(i, p => !mask[p] && !out[p], p => out[p] = 1); }
  let best = 0, label = 0, id = 1, pieces = 0;
  for (let i = 0; i < w * h; i++) if (!out[i]) { const v = ++id; const c = flood(i, p => !out[p], p => out[p] = v); if (c > 30) pieces++; if (c > best) { best = c; label = v; } }
  if (!best) return null;
  const inside = (x, y) => x >= 0 && y >= 0 && x < w && y < h && out[y * w + x] === label, s = out.indexOf(label), N = [[1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1], [1, -1]];
  let x = s % w, y = s / w | 0, d = 6; const sx = x, sy = y, poly = [];
  do { poly.push([x, y]); let k = 0; for (; k < 8; k++) { const [a, b] = N[(d + k) % 8]; if (inside(x + a, y + b)) break; } if (k === 8) break; d = (d + k) % 8; x += N[d][0]; y += N[d][1]; d = (d + 6) % 8; } while ((x !== sx || y !== sy) && poly.length < 4 * w * h);
  return { poly, area: best, pieces };
}
