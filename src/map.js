// A small satellite viewer: flies down to a place, turns the map to match the drawing and outlines the shape.
import { align, believable } from './align.js';
const TILE = 256, EARTH = 40075016.686, MAX = 19, STEP = 2, LAG = .8, KEY = import.meta.env.VITE_ESRI_KEY;
// With a key, photos count towards the free monthly allowance. Without one, Esri's older address is used, for trying things out only.
const PHOTOS = `https://${KEY ? 'ibasemaps-api.arcgis.com/arcgis' : 'server.arcgisonline.com/ArcGIS'}/rest/services/World_Imagery/MapServer`, TOKEN = KEY ? `&token=${KEY}` : '';
const url = (z, x, y) => `${PHOTOS}/tile/${z}/${y}/${x}?blankTile=false${TOKEN}`;
// Esri requires its photo suppliers to be named on the map, and the list changes, so ask for the current one.
export const suppliers = () => fetch(`${PHOTOS}?f=json${TOKEN}`).then(r => r.json()).then(r => r.copyrightText);
const ease = t => t < .5 ? 4 * t ** 3 : 1 - (2 - 2 * t) ** 3 / 2;
export class Sky {
  constructor(canvas, onTurn) {
    this.c = canvas; this.g = canvas.getContext('2d'); this.tiles = new Map(); this.view = { x: .5, y: .4, z: 1, rot: 0 }; this.onTurn = onTurn;
    new ResizeObserver(() => { const d = Math.min(devicePixelRatio || 1, 2); canvas.width = canvas.clientWidth * d; canvas.height = canvas.clientHeight * d; this.d = d; this.draw(); }).observe(canvas);
    let last; canvas.onpointerdown = e => { if (e.pointerType !== 'mouse') return; this.land(); last = [e.clientX, e.clientY]; canvas.setPointerCapture(e.pointerId); };
    canvas.onpointermove = e => { if (!last) return; const { z, rot } = this.view, k = TILE * 2 ** z, a = e.clientX - last[0], b = e.clientY - last[1]; this.view.x -= (a * Math.cos(rot) + b * Math.sin(rot)) / k; this.view.y -= (b * Math.cos(rot) - a * Math.sin(rot)) / k; last = [e.clientX, e.clientY]; this.ask(); };
    canvas.onpointerup = canvas.onpointercancel = () => last = null;
  }
  show(p) {
    const turn = Math.atan2(Math.sin(p.turn), Math.cos(p.turn)), s = Math.sin(p.lat * Math.PI / 180), x = p.lon / 360 + .5, y = .5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI);
    let reach = 0; for (const v of p.pts) reach = Math.max(reach, Math.abs(v)); const side = Math.min(this.c.clientWidth, this.c.clientHeight) || 300;
    const z = Math.min(21, Math.log2(side * .36 / (reach * p.size) * EARTH * Math.cos(p.lat * Math.PI / 180) / TILE)), from = Math.max(3, z - 11), still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const level = Math.min(MAX, Math.round(z)), path = t => { const e = ease(t); return { ...this.end, z: from + (z - from) * e, rot: turn * ease(Math.max(0, t * 1.6 - .6)) }; };
    this.place = { ...p, x, y }; const run = this.run = {}; this.flying = true; this.fade = still ? 1 : 0; this.moving = false; this.end = { x, y, z, rot: turn }; this.lags = l => l < level && l > from ? LAG : 0;
    // Photos have a monthly limit, so fetch only what the way down needs: every other zoom level, and of each just the part in the frame once it is shown.
    // The levels in between come in a little late, already enlarged. They are only seen in passing, and that takes a third of the photos.
    const stops = still ? [] : Array.from({ length: 81 }, (_, i) => path(i / 80)), fetched = [];
    for (let l = level; l >= 0; l -= STEP) { const v = stops.find(v => v.z >= l + this.lags(l)) ?? this.end; for (const at of this.cover(v, l)) { this.tile(...at, true); fetched.push(this.get(...at)?.shown); } if (still || l <= from) break; }
    const wait = Promise.race([Promise.all([...fetched, this.fitToPhoto(this.place, level)]), new Promise(r => setTimeout(r, 1500))]); let start;   // set off once the photos are in and the outline is lined up
    const step = now => {
      if (this.run !== run) return; start ??= now; const gone = still ? 1e9 : Math.max(0, now - start), t = Math.min(1, gone / 3200); if (this.flying) this.view = path(t);
      this.glow = Math.max(0, t * 5 - 4); this.fade = Math.min(1, Math.max(0, gone - 3400) / 900); this.flying = this.moving = t < 1; this.draw(); if (this.fade < 1) requestAnimationFrame(step);
    };
    wait.then(() => requestAnimationFrame(step));
  }
  // The map and the photo can be metres apart, so shift the outline onto what the photo shows, if that is clear enough.
  async fitToPhoto(p, level) {
    let reach = 0; for (const v of p.pts) reach = Math.max(reach, Math.abs(v) * p.size); const round = EARTH * Math.cos(p.lat * Math.PI / 180), fine = Math.floor(Math.log2(130 / (reach + 15) * round / TILE));
    for (let l = level; l > 13; l--) {
      const a = Math.min(l, fine), k = TILE * 2 ** a, s = TILE * 2 ** (a - l), metre = k / round, half = Math.ceil((reach + 18) * metre), x0 = p.x * k - half, y0 = p.y * k - half, jobs = [];
      for (let i = Math.floor(x0 / s); i * s < x0 + 2 * half; i++) for (let j = Math.floor(y0 / s); j * s < y0 + 2 * half; j++) { this.tile(l, i, j, true); jobs.push([i, j, this.get(l, i, j)]); }
      if (!(await Promise.all(jobs.map(v => v[2]?.done))).every(Boolean)) continue;               // no photo this close up: try further out
      if (this.place !== p) return;
      const g = new OffscreenCanvas(2 * half, 2 * half).getContext('2d', { willReadFrequently: true }); g.imageSmoothingQuality = 'high'; for (const [i, j, t] of jobs) g.drawImage(t, i * s - x0, j * s - y0, s, s);
      const r = align(g.getImageData(0, 0, 2 * half, 2 * half), p.pts.map(v => half + v * p.size * metre), 15 * metre);
      if (believable(r, p.size, metre)) { p.x += r.dx / k; p.y += r.dy / k; this.end = { ...this.end, x: p.x, y: p.y }; this.ask(); }
      return;
    }
  }
  land() { if (!this.flying) return; this.run = null; this.flying = this.moving = false; this.view = { ...this.end }; this.glow = this.fade = 1; }
  zoom(by) { this.land(); this.view.z = Math.max(2, Math.min(22, this.view.z + by)); this.ask(); }
  ask() { this.asked ??= requestAnimationFrame(() => { this.asked = null; this.draw(); }); }
  get(z, x, y) { const n = 2 ** z; return this.tiles.get(`${z}/${(x % n + n) % n}/${y}`); }
  tile(z, x, y, load) {
    const n = 2 ** z; if (y < 0 || y >= n) return; x = (x % n + n) % n; let t = this.get(z, x, y);
    if (!t && load) {
      t = new Image(); t.crossOrigin = 'anonymous'; t.done = new Promise(r => { t.onload = () => { t.ok = true; this.ask(); r(true); }; t.onerror = () => r(false); });
      t.shown = t.done.then(ok => { if (!ok && z > 1) { this.tile(z - 1, x >> 1, y >> 1, true); return this.get(z - 1, x >> 1, y >> 1)?.shown; } });   // no photo this close up: use the one further out
      t.src = url(z, x, y); this.tiles.set(`${z}/${x}/${y}`, t); if (this.tiles.size > 500) this.tiles.delete(this.tiles.keys().next().value);
    }
    return t?.ok ? t : undefined;
  }
  cover({ x, y, z, rot }, l) {               // the tiles of level l that touch the frame, which may be turned
    const n = 2 ** l, s = TILE * 2 ** (z - l), w = this.c.clientWidth / 2, h = this.c.clientHeight / 2, C = Math.abs(Math.cos(rot)), S = Math.abs(Math.sin(rot)), rx = (w * C + h * S) / s, ry = (w * S + h * C) / s, e = s / 2 * (C + S), out = [];
    for (let i = Math.floor(x * n - rx); i <= x * n + rx; i++) for (let j = Math.floor(y * n - ry); j <= y * n + ry; j++) {
      const a = (i + .5 - x * n) * s, b = (j + .5 - y * n) * s; if (Math.abs(a * Math.cos(rot) - b * Math.sin(rot)) < w + e && Math.abs(a * Math.sin(rot) + b * Math.cos(rot)) < h + e) out.push([l, i, j]);
    }
    return out;
  }
  draw() {
    const { g, c, d = 1, view: { x, y, z, rot } } = this, w = c.width / d, h = c.height / d; if (!w) return;
    g.setTransform(d, 0, 0, d, 0, 0); g.fillStyle = '#0c1f1e'; g.fillRect(0, 0, w, h); g.translate(w / 2, h / 2); g.rotate(rot); g.imageSmoothingQuality = 'high';
    const top = Math.max(0, Math.min(MAX, this.moving ? Math.ceil(z + .5) : Math.round(z)));
    for (let l = Math.max(0, top - 6); l <= top; l++) {
      const n = 2 ** l, s = TILE * 2 ** (z - l), cx = x * n, cy = y * n; g.globalAlpha = this.moving ? Math.max(0, Math.min(1, (z - l - this.lags(l) + .7) / .6)) : 1; if (!g.globalAlpha) continue;   // on the way down, fade each sharper layer in as it grows to fill the frame
      for (const [, i, j] of this.cover(this.view, l)) { const t = this.tile(l, i, j, l === top && !this.flying); if (t) g.drawImage(t, (i - cx) * s, (j - cy) * s, s + .6, s + .6); }
    }
    g.globalAlpha = 1; const p = this.place; if (p && this.glow) {
      const k = TILE * 2 ** z, m = p.size * k / (EARTH * Math.cos(p.lat * Math.PI / 180)), a = (p.x - x) * k, b = (p.y - y) * k; g.beginPath();
      for (let i = 0; i < p.pts.length; i += 2) g.lineTo(a + p.pts[i] * m, b + p.pts[i + 1] * m); g.closePath(); g.lineJoin = 'round'; g.globalAlpha = this.glow;
      g.lineWidth = 6; g.strokeStyle = '#0c1f1ecc'; g.stroke(); g.lineWidth = 3; g.strokeStyle = '#fff36b'; g.stroke(); g.globalAlpha = 1;
    }
    this.ghost(w, h, d); this.onTurn?.(rot);
  }
  // The drawing, laid over the photo. On the way down it hangs still while the ground comes up to meet it, then fades unless it was asked to stay.
  ghost(w, h, d) {
    const { g, place: p } = this, a = this.keep ? .5 : .6 * (1 - (this.fade ?? 1)); if (!p?.drawing || !a) return;
    const v = this.flying ? this.end : this.view, k = TILE * 2 ** v.z, s = p.size * k / (EARTH * Math.cos(p.lat * Math.PI / 180)) / p.scale; g.setTransform(d, 0, 0, d, 0, 0);
    g.translate(w / 2, h / 2); g.rotate(v.rot); g.translate((p.x - v.x) * k, (p.y - v.y) * k); g.rotate(-p.turn); g.scale(s, s); g.translate(-p.dx, -p.dy);
    g.beginPath(); for (let i = 0; i < p.drawing.length; i += 2) g.lineTo(p.drawing[i], p.drawing[i + 1]); g.closePath(); g.globalAlpha = a; g.fillStyle = '#ff6b3d'; g.fill(); g.globalAlpha = 1;
  }
}
