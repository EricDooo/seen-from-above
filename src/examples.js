// Ready-made drawings on a 400 x 400 board, built from simple parts. Used by the page's "try one" buttons and by the tests.
// Before adding one, check that its closest real place looks right: many good drawings have no good match.
export const poly = p => (x, y) => { let c = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) { const [a, b] = p[i], [u, v] = p[j]; if (b > y !== v > y && x < (u - a) * (y - b) / (v - b) + a) c = !c; } return c; };
const oval = (cx, cy, a, b = a) => (x, y) => ((x - cx) / a) ** 2 + ((y - cy) / b) ** 2 <= 1;
const line = (p, w) => (x, y) => p.some(([a, b], i) => { if (!i) return false; const [u, v] = p[i - 1], l = (a - u) ** 2 + (b - v) ** 2, t = Math.max(0, Math.min(1, ((x - u) * (a - u) + (y - v) * (b - v)) / l)); return Math.hypot(x - u - t * (a - u), y - v - t * (b - v)) <= w / 2; });
const any = (...f) => (x, y) => f.some(g => g(x, y)), range = (n, f) => Array.from({ length: n }, (_, i) => f(i / (n - 1)));
const less = (f, ...g) => (x, y) => f(x, y) && !g.some(h => h(x, y)), box = (a, b, c, d) => (x, y) => x >= a && x <= c && y >= b && y <= d, both = f => (x, y) => f(x, y) || f(400 - x, y);
const polar = f => poly(range(241, t => { const a = t * 2 * Math.PI, r = f(a); return [200 + r * Math.sin(a), 200 - r * Math.cos(a)]; }));
const blob = p => poly(p.flatMap((b, i) => {          // a smooth closed curve through these points
  const a = p.at(i - 1), c = p[(i + 1) % p.length], d = p[(i + 2) % p.length];
  return range(13, t => [0, 1].map(j => .5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t ** 3))).slice(0, 12);
}));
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
  Mouse: any(oval(200,240,98), both(oval(100,130,60))),
  Hand: any(blob([[130,220],[200,200],[270,220],[272,300],[240,360],[160,360],[130,300]]), line([[150,240],[122,100]], 34), line([[185,220],[178,60]], 34), line([[220,220],[234,68]], 34), line([[252,240],[286,110]], 32), line([[145,315],[60,235]], 38)),
  Spiral: line(range(140, t => { const a = t * 4.2 * Math.PI, r = 8 + 145 * t; return [200 + r * Math.cos(a), 200 + r * Math.sin(a)]; }), 32),
  Cog: polar(a => (a * 8 / (2 * Math.PI) + .25) % 1 < .5 ? 150 : 110),
  Pizza: (x, y) => oval(200,200,145)(x, y) && !(x > 190 && Math.abs(y - 200) < (x - 190) * .62),
  'Light bulb': any(oval(200,150,105), poly([[145,225],[255,225],[238,340],[162,340]])),
  Butterfly: any(both(any(oval(120,135,82,72), oval(142,265,60,62))), oval(200,200,18,115)),
  Turtle: any(oval(200,200,105,82), oval(325,200,34,27), oval(130,112,30,38), oval(272,112,30,38), oval(130,288,30,38), oval(272,288,30,38), poly([[105,185],[60,200],[105,215]])),
  'Chess rook': poly([[95,50],[135,50],[135,85],[175,85],[175,50],[225,50],[225,85],[265,85],[265,50],[305,50],[305,135],[265,165],[275,290],[320,315],[320,355],[80,355],[80,315],[125,290],[135,165],[95,135]]),
  'Question mark': any(line(range(40, t => { const a = (1.05 + 1.35 * t) * Math.PI; return [195 + 82 * Math.cos(a), 135 + 78 * Math.sin(a)]; }), 46), line([[218,207],[195,250],[195,330]], 46)),
  'Gingerbread man': any(oval(200,90,54), line([[200,140],[200,235]], 95), line([[85,180],[315,180]], 52), both(line([[185,235],[125,340]], 56))),
  Bone: any(line([[115,200],[285,200]], 52), both(any(oval(92,163,40), oval(92,237,40)))),
  Flower: polar(a => 105 + 42 * Math.cos(5 * a)),
  Boot: poly([[130,50],[240,50],[240,220],[330,260],[352,300],[352,345],[210,345],[195,325],[185,345],[130,345]]),
  Clover: any(oval(200,115,62), oval(125,205,62), oval(275,205,62), line([[200,180],[210,280],[235,350]], 24), oval(200,185,40)),
  Horseshoe: line(range(50, t => { const a = (.62 + 1.76 * t) * Math.PI; return [200 + 108 * Math.cos(a), 195 + 125 * Math.sin(a)]; }), 48),
  Sword: any(poly([[200,15],[222,50],[222,265],[178,265],[178,50]]), line([[125,272],[275,272]], 28), line([[200,280],[200,365]], 28), oval(200,368,22)),
  Propeller: any(...[0, 1, 2].map(i => { const a = i * 2 * Math.PI / 3; return line([[200, 200], [200 + 145 * Math.sin(a), 200 - 145 * Math.cos(a)]], 62); })),
  Tooth: blob([[105,85],[200,105],[295,85],[315,170],[275,335],[240,325],[200,225],[160,325],[125,335],[85,170]]),
  'Ice cream': any(oval(200,130,88), poly([[118,160],[282,160],[200,370]])),
  'T-shirt': poly([[130,65],[165,65],[200,92],[235,65],[270,65],[375,140],[332,205],[285,175],[285,345],[115,345],[115,175],[68,205],[25,140]]),
};
export const SHOWN = ['Star', 'Mouse', 'Hand', 'Spiral', 'Butterfly', 'Turtle', 'Cat', 'Heart', 'Moon', 'Guitar', 'Light bulb', 'Cog', 'Pizza', 'Gingerbread man', 'Question mark', 'Chess rook', 'Mushroom', 'Flower', 'Clover', 'Plane', 'Propeller', 'Key', 'Sword', 'Bone', 'Horseshoe', 'Boot', 'Fish', 'Tooth', 'Ice cream', 'T-shirt'];   // the ones on the page
// The closest outline isn't always the best to look at: some places are hidden by trees or have been rebuilt. These were picked by looking at the photos.
export const BEST = { Spiral: 'way/1429646599', Butterfly: 'way/1220672872', Pizza: 'way/732358299', 'Chess rook': 'way/261539432', Cat: 'way/380734740', Tooth: 'way/817959111', 'Ice cream': 'way/680075819', 'T-shirt': 'way/465903066' };
export const raster = (inside, n = 200) => Uint8Array.from({ length: n * n }, (_, i) => inside((i % n + .5) * 400 / n, ((i / n | 0) + .5) * 400 / n) ? 1 : 0);
