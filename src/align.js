// The map and the satellite photo are often a few metres apart. This finds the small shift that best puts an outline on what the photo shows.
// image: { data, width, height } (RGBA); outline: x, y pairs in image pixels; most: furthest shift to try, in pixels.
// Returns { dx, dy, before, after }: the shift, and how clearly the outline separates inside from outside without and with it.
export function align({ data, width: w, height: h }, outline, most) {
  const n = outline.length / 2; let area = 0, box = [1e9, 1e9, -1e9, -1e9];
  for (let i = 0, j = n - 1; i < n; j = i++) { const [x, y] = [outline[2 * i], outline[2 * i + 1]]; area += outline[2 * j] * y - x * outline[2 * j + 1]; box = [Math.min(box[0], x), Math.min(box[1], y), Math.max(box[2], x), Math.max(box[3], y)]; }
  const off = Math.max(1.5, Math.min(6, Math.sqrt(Math.abs(area) / 2) * .09)), side = [new Float32Array(n * 2), new Float32Array(n * 2)];     // points just inside and just outside the edge
  for (let i = 0; i < n; i++) {
    const a = (i + 1) % n, b = (i + n - 1) % n, x = outline[2 * a] - outline[2 * b], y = outline[2 * a + 1] - outline[2 * b + 1], l = Math.hypot(x, y) * Math.sign(area) || 1;
    side[0][2 * i] = outline[2 * i] - y / l * off; side[0][2 * i + 1] = outline[2 * i + 1] + x / l * off; side[1][2 * i] = outline[2 * i] + y / l * off; side[1][2 * i + 1] = outline[2 * i + 1] - x / l * off;
  }
  const at = (x, y, c) => { x = Math.max(0, Math.min(w - 1.001, x)); y = Math.max(0, Math.min(h - 1.001, y)); const i = x | 0, j = y | 0, f = x - i, g = y - j, o = (j * w + i) * 4 + c; return (data[o] * (1 - f) + data[o + 4] * f) * (1 - g) + (data[o + 4 * w] * (1 - f) + data[o + 4 * w + 4] * f) * g; };
  const clear = (dx, dy) => {               // the average colour step across the edge, compared with how uneven that step is
    const m = [0, 0, 0]; let q = 0;
    for (let i = 0; i < n; i++) for (let c = 0; c < 3; c++) { const v = at(side[0][2 * i] + dx, side[0][2 * i + 1] + dy, c) - at(side[1][2 * i] + dx, side[1][2 * i + 1] + dy, c); m[c] += v / n; q += v * v / n; }
    const step = m[0] ** 2 + m[1] ** 2 + m[2] ** 2; return Math.sqrt(step / (q - step + 150));
  };
  const before = clear(0, 0); let best = { dx: 0, dy: 0, after: before, rank: before };
  const attempt = (dx, dy) => { const r = Math.hypot(dx, dy); if (r > most) return; const after = clear(dx, dy), rank = after * (1 - .35 * (r / most) ** 2); if (rank > best.rank) best = { dx, dy, after, rank }; };     // nearer shifts win ties
  const step = Math.max(1, most / 24); for (let y = -most; y <= most; y += step) for (let x = -most; x <= most; x += step) attempt(x, y);
  for (let s = step / 2; s > .2; s /= 2) { const { dx, dy } = best; for (const [a, b] of [[s, 0], [-s, 0], [0, s], [0, -s], [s, s], [s, -s], [-s, s], [-s, -s]]) attempt(dx + a, dy + b); }
  return { dx: best.dx, dy: best.dy, before, after: best.after };
}
// Whether to believe a shift: the further it goes, in metres and compared with the place itself, the clearer the photo has to be.
// A long shift also needs more proof if the outline already fitted fairly well where it was.
// Otherwise a building's outline can end up on its shadow. size: the place's size in metres; metre: pixels per metre.
export function believable({ dx, dy, before, after }, size, metre) { const far = Math.hypot(dx, dy) / metre; return after - before * Math.min(.5, far / 16) > .45 + .07 * far + .8 * far / size; }
