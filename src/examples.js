// Ready-made drawings on a 400 x 400 board, built from simple parts. Used by the page's "try one" buttons and by the tests.
const poly = p => (x, y) => { let c = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) { const [a, b] = p[i], [u, v] = p[j]; if (b > y !== v > y && x < (u - a) * (y - b) / (v - b) + a) c = !c; } return c; };
const oval = (cx, cy, a, b = a) => (x, y) => ((x - cx) / a) ** 2 + ((y - cy) / b) ** 2 <= 1;
const line = (p, w) => (x, y) => p.some(([a, b], i) => { if (!i) return false; const [u, v] = p[i - 1], l = (a - u) ** 2 + (b - v) ** 2, t = Math.max(0, Math.min(1, ((x - u) * (a - u) + (y - v) * (b - v)) / l)); return Math.hypot(x - u - t * (a - u), y - v - t * (b - v)) <= w / 2; });
const any = (...f) => (x, y) => f.some(g => g(x, y)), range = (n, f) => Array.from({ length: n }, (_, i) => f(i / (n - 1)));
export const EXAMPLES = {
  Duck: any(oval(190, 250, 120, 65), oval(280, 150, 50), poly([[320, 140], [380, 160], [320, 172]]), poly([[80, 240], [40, 180], [130, 215]])),
  Guitar: any(oval(130, 270, 70), oval(195, 205, 50), line([[195, 205], [350, 50]], 24)),
  Mushroom: any((x, y) => y <= 200 && oval(200, 200, 140, 120)(x, y), poly([[165, 195], [235, 195], [250, 330], [150, 330]])),
  Cat: any(oval(200, 220, 110), poly([[100, 190], [105, 70], [190, 120]]), poly([[300, 190], [295, 70], [210, 120]])),
  Heart: poly(range(200, t => { t *= 2 * Math.PI; return [200 + 144 * Math.sin(t) ** 3, 190 - 9 * (13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t))]; })),
  'Letter T': poly([[80, 80], [320, 80], [320, 140], [230, 140], [230, 330], [170, 330], [170, 140], [80, 140]]),
  House: poly([[100, 340], [100, 190], [60, 190], [200, 60], [340, 190], [300, 190], [300, 340]]),
  Moon: (x, y) => oval(200, 200, 140)(x, y) && !oval(260, 180, 120)(x, y),
  Arrow: poly([[50, 170], [230, 170], [230, 110], [350, 200], [230, 290], [230, 230], [50, 230]]),
  'Letter S': line(range(60, t => [200 + 85 * Math.sin(.6 + t * (2 * Math.PI - 1.2)), 70 + 260 * t]), 55),
  Star: poly(range(11, t => { const i = Math.round(t * 10), r = i % 2 ? 62 : 150; return [200 + r * Math.sin(i * Math.PI / 5), 200 - r * Math.cos(i * Math.PI / 5)]; }).slice(0, 10)),
  Fish: any(oval(180, 200, 110, 60), poly([[270, 200], [350, 140], [350, 260]])),
  Sailboat: any(poly([[60, 270], [340, 270], [290, 330], [110, 330]]), poly([[195, 60], [195, 275], [320, 275]]), poly([[190, 275], [190, 110], [90, 275]])),
  Key: any(oval(110, 200, 65), line([[150, 200], [350, 200]], 30), poly([[300, 200], [325, 200], [325, 260], [300, 260]]), poly([[335, 200], [362, 200], [362, 250], [335, 250]])),
  Plane: any(line([[60, 200], [345, 200]], 42), poly([[170, 200], [225, 200], [160, 50], [120, 50]]), poly([[170, 200], [225, 200], [160, 350], [120, 350]]), poly([[60, 200], [100, 200], [75, 130], [45, 130]]), poly([[60, 200], [100, 200], [75, 270], [45, 270]])),
  Tree: any(poly([[200, 40], [310, 200], [90, 200]]), poly([[200, 120], [335, 290], [65, 290]]), poly([[175, 285], [225, 285], [225, 360], [175, 360]])),
};
export const raster = (inside, n = 200) => Uint8Array.from({ length: n * n }, (_, i) => inside((i % n + .5) * 400 / n, ((i / n | 0) + .5) * 400 / n) ? 1 : 0);
