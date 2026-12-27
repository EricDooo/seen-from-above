"""Turn raw OpenStreetMap outlines into the compact files the website loads (data/shapes.bin and data/names.bin, both gzipped).
Usage: python tools/build_data.py <folder with castle, famous, bunker and towns .tsv.gz>     (raw/sample.jsonl.gz is always added)
raw/useful.txt.gz lists the outlines that came closest to 420 emoji, symbol and letter shapes. Those are always kept.
Each outline becomes 48 evenly spaced points, centred and scaled to area 1. Points are stored as whole numbers from -127 to 127, where 127 means that outline's own reach."""
import cv2, gzip, json, pathlib, re, sys
from concurrent.futures import ProcessPoolExecutor
import numpy as np
K, REACH, PLAIN = 48, 3.15, 150                     # PLAIN: how many near-rectangles to keep per type, spread over proportions
TYPES = ['building', 'swimming_pool', 'bunker', 'park', 'castle']
TOTAL = 300000                                       # how many outlines the site holds

def outline(g):
    """(points, lon, lat, size, perimeter, reach, rectangle proportions or 0) for one ring of [lon, lat], or None."""
    g = g[:-1] if len(g) > 1 and (g[0] == g[-1]).all() else g
    if len(g) < 3: return None
    (lon0, lat0), k = g.mean(0), 111320; cos = np.cos(np.radians(lat0)); q = np.c_[(g[:, 0] - lon0) * cos, lat0 - g[:, 1]] * k      # metres, north up
    m = cv2.moments((q * 100).astype('f4').reshape(-1, 1, 2)); area = abs(m['m00']) / 1e4
    if not 6 <= area < 5e7: return None
    c = np.array([m['m10'], m['m01']]) / m['m00'] / 100; s = np.sqrt(area); p = (q - c) / s; p = np.r_[p, p[:1]]
    l = np.r_[0, np.cumsum(np.hypot(*np.diff(p, axis=0).T))]; t = np.linspace(0, l[-1], K, endpoint=False); pts = np.c_[np.interp(t, l, p[:, 0]), np.interp(t, l, p[:, 1])]; reach = np.abs(pts).max()
    if reach > REACH: return None                    # far too long and thin
    w, h = cv2.minAreaRect((q * 100).astype('f4'))[1]; plain = max(w, h) / max(min(w, h), 1) if area * 1e4 / max(w * h, 1) > .95 else 0
    pts = np.round(pts / reach * 127).astype('i1'); x, y = pts.astype(float).T; own = 127 / np.sqrt(max(1, abs(np.dot(x, np.roll(y, -1)) - np.dot(y, np.roll(x, -1))) / 2))
    if own > REACH: return None                      # the page works out the scale from the stored points, so check that one too
    return pts, lon0 + c[0] / k / cos, lat0 - c[1] / k, s, l[-1], reach, plain

unquote = lambda s: re.sub(r'\\(.)', r'\1', re.sub(r'^"|"(@[\w-]+)?$', '', s)).strip()
def biggest_ring(wkt):
    rings = [r for r in re.findall(r'\(\(([^()]+)\)', wkt)]       # outer rings only: the ones right after a double bracket
    return max((np.array(re.split('[ ,]+', r.strip()), float).reshape(-1, 2) for r in rings), key=lambda a: abs(np.dot(a[:-1, 0] - a[0, 0], a[1:, 1] - a[0, 1]) - np.dot(a[1:, 0] - a[0, 0], a[:-1, 1] - a[0, 1])), default=None)
def read_lines(job):
    kind, head, lines = job; out = []
    for line in lines:
        v = dict(zip(head, line.rstrip('\n').split('\t')))
        if 'POLYGON' not in v.get('?g', ''): continue
        ring = biggest_ring(v['?g']); o = ring is not None and outline(ring)
        if not o: continue
        m = re.search(r'/(way|relation)/(\d+)', v['?s'])
        if m: out.append((kind, int(m[2]) * (1 if m[1] == 'way' else -1), unquote(v.get('?en', '')) or unquote(v.get('?name', '')), unquote(v.get('?w', '')), *o))
    return out
def jobs(folder):
    for kind in ('castle', 'famous', 'bunker'):
        f = gzip.open(folder / f'{kind}.tsv.gz', 'rt', encoding='utf-8'); head = next(f).rstrip('\n').split('\t'); block = []
        for line in f:
            block.append(line)
            if len(block) == 4000: yield kind, head, block; block = []
        if block: yield kind, head, block

def rarity(rows):
    """How many outlines of the same set look alike, for each row. Shapes count as alike when their turn-proof Fourier sizes round to the same values."""
    p = np.array([r[4] for r in rows], 'f4') * np.array([r[9] for r in rows], 'f4')[:, None, None] / 127; z = p[..., 0] + 1j * p[..., 1]
    F = np.abs(np.fft.fft(z, axis=1))[:, [1, 47, 2, 46, 3, 45, 4, 44, 5, 43]] / K; swap = F[:, 0] < F[:, 1]; F[swap] = F[swap][:, [1, 0, 3, 2, 5, 4, 7, 6, 9, 8]]
    _, g, c = np.unique(np.round(F / .12).astype(int), axis=0, return_inverse=True, return_counts=True); return c[g.ravel()]
def split_plain(rows):
    plain = sorted((r for r in rows if r[10]), key=lambda r: r[10]); return [r for r in rows if not r[10]] + [plain[i] for i in sorted(set(np.linspace(0, len(plain) - 1, min(PLAIN, len(plain))).astype(int)))] if plain else rows
def nearest_towns(folder, lon, lat):
    names, at = [], []
    for line in list(gzip.open(folder / 'towns.tsv.gz', 'rt', encoding='utf-8'))[1:]:
        s, name, en, _, g = line.rstrip('\n').split('\t'); m = re.search(r'(-?[\d.]+) (-?[\d.]+)', g)
        if m: names.append(unquote(en) or unquote(name)); at.append((float(m[1]), float(m[2])))
    ball = lambda a: np.stack([np.cos(np.radians(a[:, 1])) * np.cos(np.radians(a[:, 0])), np.cos(np.radians(a[:, 1])) * np.sin(np.radians(a[:, 0])), np.sin(np.radians(a[:, 1]))], 1).astype('f4')
    i, d = cv2.flann_Index(ball(np.array(at)), dict(algorithm=1, trees=4)).knnSearch(ball(np.c_[lon, lat]), 1, params=dict(checks=128)); return [names[a] if e < (80 / 6371) ** 2 else '' for a, e in zip(i[:, 0], d[:, 0])]

if __name__ == '__main__':
    folder = pathlib.Path(sys.argv[1]); useful = {int(v) for v in gzip.open('raw/useful.txt.gz', 'rt').read().split()}; sets = {k: {} for k in ('castle', 'famous', 'bunker', 'sample')}
    with ProcessPoolExecutor(8) as pool:
        for part in pool.map(read_lines, jobs(folder)):
            for r in part: sets[r[0]].setdefault(r[1], r)
    for line in gzip.open('raw/sample.jsonl.gz', 'rt', encoding='utf-8'):
        kind, _, osm, name, g = json.loads(line)
        if kind != 'bunker' and kind in TYPES and (o := outline(np.array(g, float))): sets['sample'][osm] = (kind, osm, name, '', *o)
    seen, pool, alike = set(), [], []
    for k in ('castle', 'famous', 'sample', 'bunker'):
        fresh = [r for i, r in sets[k].items() if i not in seen]; seen.update(sets[k]); groups = [[r for r in fresh if r[0] == t] for t in TYPES] if k == 'sample' else [fresh]
        for g in filter(None, groups): good = split_plain(g); pool += good; alike.append(rarity(good))
    # keep everything on the useful list, then fill up at random with rarer shapes likelier to stay
    chance = np.random.default_rng(1).exponential(size=len(pool)) * np.concatenate(alike) ** .75; chance[[r[1] in useful for r in pool]] = 0; rows = [pool[i] for i in np.sort(np.argsort(chance)[:TOTAL])]
    print(f'{len(pool)} outlines after dropping plain rectangles, {len(rows)} kept, {int((chance == 0).sum())} of them from the useful list;', {k: sum(r[0] == k for r in rows) for k in ('castle', 'famous', *TYPES[:4])})
    town = nearest_towns(folder, np.array([r[5] for r in rows]), np.array([r[6] for r in rows])); index = lambda v: (lambda u: (u, {s: i for i, s in enumerate(u)}))([''] + sorted({s for s in v if s}))
    (names, ni), (places, pi), (wikis, wi) = index([r[2] for r in rows]), index(town), index([r[3] for r in rows]); kind = {'famous': 'building'}
    col = lambda f, t: np.array([f(r) for r in rows], t)
    P = col(lambda r: r[4], 'i1').astype(int); bends = np.diff(np.diff(P, axis=1, prepend=0), axis=1, prepend=0) & 255        # changes of direction zip far smaller than points
    cols = [col(lambda r: r[1], 'i4'), np.round(col(lambda r: r[5], 'f8') * 1e7).astype('i4'), np.round(col(lambda r: r[6], 'f8') * 1e7).astype('i4'), col(lambda r: r[7], 'f4'),
            col(lambda r: ni[r[2]], 'u4'), col(lambda r: wi[r[3]], 'u4'), np.array([pi[t] for t in town], 'u2'), col(lambda r: TYPES.index(kind.get(r[0], r[0])), 'u1'), np.ascontiguousarray(bends.transpose(2, 1, 0).astype('u1'))]
    assert len(places) < 65536 and max(abs(r[1]) for r in rows) < 2 ** 31; pack = lambda name, data: pathlib.Path('data', name).write_bytes(gzip.compress(data, 9, mtime=0)) / 1e6
    a = pack('shapes.bin', b''.join(c.tobytes() for c in cols)); b = pack('names.bin', json.dumps(dict(count=len(rows), points=K, types=TYPES, places=places, names=names, wikis=wikis), ensure_ascii=False, separators=(',', ':')).encode())
    print(len(rows), 'outlines on the site;', f'{a:.1f} MB of shapes, {b:.1f} MB of names; {len(places)} towns')
