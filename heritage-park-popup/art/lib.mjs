// Shared helpers for the procedural art generator (Node, @napi-rs/canvas).
// All illustration coordinates are in design units (u); canvases are 4 px per u.
import { createCanvas, GlobalFonts, Path2D } from '@napi-rs/canvas';
import fs from 'fs';
import path from 'path';

export { Path2D };
export const PX = 4; // pixels per design unit

const FONT_DIR = 'node_modules/@fontsource';
GlobalFonts.registerFromPath(`${FONT_DIR}/cinzel-decorative/files/cinzel-decorative-latin-700-normal.woff2`, 'Cinzel Decorative');
GlobalFonts.registerFromPath(`${FONT_DIR}/cinzel/files/cinzel-latin-700-normal.woff2`, 'Cinzel');
GlobalFonts.registerFromPath(`${FONT_DIR}/cormorant-garamond/files/cormorant-garamond-latin-600-italic.woff2`, 'Cormorant Garamond');
export const FT = '"Cinzel Decorative"', FC = 'Cinzel', FI = '"Cormorant Garamond"';

export const mk = (w, h) => createCanvas(Math.max(1, Math.round(w)), Math.max(1, Math.round(h)));

/* ---------------- deterministic randomness + noise ---------------- */
export function rng(seed) {
  let s = (Math.abs(Math.floor(seed)) % 2147483646) + 1;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}
export const hsh = (x, y, s = 0) => {
  let h = (Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(s | 0, 1442695041)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};
// value noise, optionally periodic with period P (in lattice cells)
export function vn(x, y, P = 0, s = 0) {
  let xi = Math.floor(x), yi = Math.floor(y);
  const xf = x - xi, yf = y - yi, u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  let x1 = xi + 1, y1 = yi + 1;
  if (P) { xi = ((xi % P) + P) % P; yi = ((yi % P) + P) % P; x1 = ((x1 % P) + P) % P; y1 = ((y1 % P) + P) % P; }
  const a = hsh(xi, yi, s), b = hsh(x1, yi, s), c = hsh(xi, y1, s), d = hsh(x1, y1, s);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
export function fbm(x, y, oct = 4, P = 0, s = 0) {
  let sum = 0, amp = 0.5, f = 1, norm = 0;
  for (let i = 0; i < oct; i++) { sum += amp * vn(x * f, y * f, P ? P * f : 0, s + i * 31); norm += amp; f *= 2; amp *= 0.5; }
  return sum / norm;
}
export const cl = (x) => (x < 0 ? 0 : x > 1 ? 1 : x);
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, x) => { const t = cl((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const hex = (h) => { const n = parseInt(h.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
export const rgba = (h, a) => { const [r, g, b] = hex(h); return `rgba(${r},${g},${b},${a})`; };

/* ---------------- alpha / distance utilities ---------------- */
export function alphaOf(c) {
  const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data, o = new Float32Array(c.width * c.height);
  for (let i = 0; i < o.length; i++) o[i] = d[i * 4 + 3] / 255;
  return o;
}
// exact Euclidean distance transform (Felzenszwalb & Huttenlocher), distance in px to nearest "inside" pixel
function edt1d(f, n, d, v, z) {
  let k = 0; v[0] = 0; z[0] = -1e20; z[1] = 1e20;
  for (let q = 1; q < n; q++) {
    let s = ((f[q] + q * q) - (f[v[k]] + v[k] * v[k])) / (2 * q - 2 * v[k]);
    while (s <= z[k]) { k--; s = ((f[q] + q * q) - (f[v[k]] + v[k] * v[k])) / (2 * q - 2 * v[k]); }
    k++; v[k] = q; z[k] = s; z[k + 1] = 1e20;
  }
  k = 0;
  for (let q = 0; q < n; q++) { while (z[k + 1] < q) k++; d[q] = (q - v[k]) * (q - v[k]) + f[v[k]]; }
}
export function distanceField(mask, W, H, thr = 0.5) {
  const INF = 1e20, g = new Float64Array(W * H);
  for (let i = 0; i < W * H; i++) g[i] = mask[i] >= thr ? 0 : INF;
  const n = Math.max(W, H), f = new Float64Array(n), d = new Float64Array(n), v = new Int32Array(n), z = new Float64Array(n + 1);
  for (let x = 0; x < W; x++) { for (let y = 0; y < H; y++) f[y] = g[y * W + x]; edt1d(f, H, d, v, z); for (let y = 0; y < H; y++) g[y * W + x] = d[y]; }
  for (let y = 0; y < H; y++) { for (let x = 0; x < W; x++) f[x] = g[y * W + x]; edt1d(f, W, d, v, z); for (let x = 0; x < W; x++) g[y * W + x] = Math.sqrt(d[x]); }
  return g;
}
export function boxBlur(a, W, H, r) {
  if (r < 1) return a;
  const t = new Float32Array(a.length);
  for (let pass = 0; pass < 2; pass++) {
    for (let y = 0; y < H; y++) { let s = 0; const o = y * W; for (let x = -r; x <= r; x++) s += a[o + Math.min(W - 1, Math.max(0, x))]; for (let x = 0; x < W; x++) { t[o + x] = s / (2 * r + 1); s += a[o + Math.min(W - 1, x + r + 1)] - a[o + Math.max(0, x - r)]; } }
    for (let x = 0; x < W; x++) { let s = 0; for (let y = -r; y <= r; y++) s += t[Math.min(H - 1, Math.max(0, y)) * W + x]; for (let y = 0; y < H; y++) { a[y * W + x] = s / (2 * r + 1); s += t[Math.min(H - 1, y + r + 1) * W + x] - t[Math.max(0, y - r) * W + x]; } }
  }
  return a;
}

/* ---------------- drawing helpers (design units) ---------------- */
export const star4 = (cx, cy, r, ri) => `M${cx},${cy - r}L${cx + ri},${cy - ri}L${cx + r},${cy}L${cx + ri},${cy + ri}L${cx},${cy + r}L${cx - ri},${cy + ri}L${cx - r},${cy}L${cx - ri},${cy - ri}Z`;
export const starN = (cx, cy, R, r, n = 5, rot = -Math.PI / 2) => { let d = ''; for (let i = 0; i < n * 2; i++) { const a = rot + i * Math.PI / n, rr = i % 2 ? r : R; d += (i ? 'L' : 'M') + (cx + Math.cos(a) * rr).toFixed(2) + ',' + (cy + Math.sin(a) * rr).toFixed(2); } return d + 'Z'; };
export function linGrad(x, x0, y0, x1, y1, stops) { const g = x.createLinearGradient(x0, y0, x1, y1); stops.forEach(([o, c]) => g.addColorStop(o, c)); return g; }
export function radGrad(x, cx, cy, r0, r1, stops, fx, fy) { const g = x.createRadialGradient(fx ?? cx, fy ?? cy, r0, cx, cy, r1); stops.forEach(([o, c]) => g.addColorStop(o, c)); return g; }
export function fillPath(x, d, fill) { x.fillStyle = fill; x.fill(typeof d === 'string' ? new Path2D(d) : d); }
export function strokePath(x, d, stroke, w, cap = 'round') { x.strokeStyle = stroke; x.lineWidth = w; x.lineCap = cap; x.lineJoin = 'round'; x.stroke(typeof d === 'string' ? new Path2D(d) : d); }
export function ellipse(x, cx, cy, rx, ry, fill, rot = 0) { x.beginPath(); x.ellipse(cx, cy, Math.abs(rx), Math.abs(ry), rot, 0, Math.PI * 2); x.fillStyle = fill; x.fill(); }
export function rect(x, x0, y0, w, h, fill) { x.fillStyle = fill; x.fillRect(x0, y0, w, h); }
export function rrect(x, x0, y0, w, h, r, fill) { x.beginPath(); x.roundRect(x0, y0, w, h, r); x.fillStyle = fill; x.fill(); }

// text along a quadratic curve, letters rotated to the tangent
export function curveText(x, str, p0, p1, p2, font, fill, stroke, lw, tracking = 0) {
  x.save(); x.font = font; x.textAlign = 'center'; x.textBaseline = 'alphabetic';
  const q = (t) => [(1 - t) ** 2 * p0[0] + 2 * (1 - t) * t * p1[0] + t * t * p2[0], (1 - t) ** 2 * p0[1] + 2 * (1 - t) * t * p1[1] + t * t * p2[1]];
  const N = 600, cum = [0]; let L0 = 0, pr = q(0);
  for (let i = 1; i <= N; i++) { const pt = q(i / N); L0 += Math.hypot(pt[0] - pr[0], pt[1] - pr[1]); cum.push(L0); pr = pt; }
  const ch = [...str], ws = ch.map((c) => x.measureText(c).width + tracking), tw = ws.reduce((a, b) => a + b, 0) - tracking;
  let s = (L0 - tw) / 2;
  const glyphs = [];
  ch.forEach((c, j) => {
    const w = ws[j], m = s + (w - tracking) / 2; let i = 0; while (i < N && cum[i] < m) i++;
    const t = i / N, pt = q(t), dx = 2 * (1 - t) * (p1[0] - p0[0]) + 2 * t * (p2[0] - p1[0]), dy = 2 * (1 - t) * (p1[1] - p0[1]) + 2 * t * (p2[1] - p1[1]);
    glyphs.push([c, pt, Math.atan2(dy, dx)]); s += w;
  });
  const pass = (fn) => glyphs.forEach(([c, pt, a]) => { x.save(); x.translate(pt[0], pt[1]); x.rotate(a); fn(c); x.restore(); });
  if (stroke) pass((c) => { x.lineWidth = lw; x.lineJoin = 'round'; x.strokeStyle = stroke; x.strokeText(c, 0, 0); });
  pass((c) => { x.fillStyle = typeof fill === 'function' ? fill(x) : fill; x.fillText(c, 0, 0); });
  x.restore();
}

/* ---------------- the Piece painter ----------------
   Each pop-up piece is painted on three canvases sharing one transform:
   A  = albedo (flat-lit art, transparent background)
   E  = emissive (black background, light sources only)
   T  = twinkle id map (R = 0 steady light, 1..255 twinkle phase id)
   Thin parts (wires, pickets) are also drawn into a separate mask so the die-cut
   margin around them can be narrower than the 4 u margin around solid shapes. */
export class Piece {
  constructor(name, wu, hu, seed = 1) {
    this.name = name; this.wu = wu; this.hu = hu; this.W = Math.round(wu * PX); this.H = Math.round(hu * PX);
    this.A = mk(this.W, this.H); this.E = mk(this.W, this.H); this.T = mk(this.W, this.H); this.thin = mk(this.W, this.H);
    for (const c of [this.A, this.E, this.T, this.thin]) c.getContext('2d').scale(PX, PX);
    const e = this.E.getContext('2d'); e.fillStyle = '#000'; e.fillRect(0, 0, wu, hu);
    const t = this.T.getContext('2d'); t.fillStyle = '#000'; t.fillRect(0, 0, wu, hu);
    this.a = this.A.getContext('2d'); this.e = e; this.t = t; this.th = this.thin.getContext('2d');
    this.rnd = rng(seed); this.nextId = 1; this.hasEmissive = false;
  }
  id() { const v = this.nextId; this.nextId = (this.nextId % 254) + 1; return v; }
  // a light source: painted bulb/glass on the albedo, bright core on emissive, id on twinkle map
  light(cx, cy, r, col, { twinkle = true, core = '#fff8e0', shape = null, emR = null, strength = 1 } = {}) {
    this.hasEmissive = true;
    const a = this.a, e = this.e, t = this.t;
    if (shape) fillPath(a, shape, col); else ellipse(a, cx, cy, r, r, col);
    // emissive: full brightness in its own colour, hot core
    e.save(); e.globalAlpha = strength;
    if (shape) fillPath(e, shape, col); else ellipse(e, cx, cy, emR ?? r, emR ?? r, col);
    ellipse(e, cx, cy - r * 0.15, r * 0.45, r * 0.55, core); e.restore();
    ellipse(a, cx - r * 0.3, cy - r * 0.35, r * 0.28, r * 0.32, 'rgba(255,255,255,.55)');
    if (twinkle) { const id = this.id(); const v = `rgb(${id},${id},${id})`; if (shape) fillPath(t, shape, v); ellipse(t, cx, cy, r * 1.6, r * 1.6, v); }
  }
  // emissive-only paint (windows etc.) - caller paints albedo separately
  glowShape(d, col, strength = 1) { this.hasEmissive = true; this.e.save(); this.e.globalAlpha = strength; fillPath(this.e, d, col); this.e.restore(); }
}

/* ---------------- gouache / print treatment ----------------
   Gives flat vector colour the look of hand-painted gouache: pigment pooled at
   shape edges, faint brush strokes, low-frequency mottle and fine grain.
   No lighting is baked in (spec §5.1) - only pigment density variation. */
export function gouache(c, seed = 1, amt = 1) {
  const W = c.width, H = c.height, x = c.getContext('2d'), img = x.getImageData(0, 0, W, H), D = img.data;
  const lum = new Float32Array(W * H);
  for (let i = 0; i < W * H; i++) lum[i] = (D[i * 4] * 0.3 + D[i * 4 + 1] * 0.59 + D[i * 4 + 2] * 0.11) / 255 * (D[i * 4 + 3] / 255);
  // colour-edge strength (pigment pooling) at ~1u scale
  const edge = new Float32Array(W * H);
  for (let y = 1; y < H - 1; y++) for (let xx = 1; xx < W - 1; xx++) {
    const i = y * W + xx;
    const gx = lum[i + 1] - lum[i - 1] + 0.5 * (lum[i - W + 1] - lum[i - W - 1] + lum[i + W + 1] - lum[i + W - 1]);
    const gy = lum[i + W] - lum[i - W] + 0.5 * (lum[i + W - 1] - lum[i - W - 1] + lum[i + W + 1] - lum[i - W + 1]);
    edge[i] = Math.min(1, Math.hypot(gx, gy) * 2.2);
  }
  const eb = boxBlur(edge.slice(), W, H, 2), ew = boxBlur(edge.slice(), W, H, 7);
  const s = seed * 13.1;
  for (let y = 0; y < H; y++) for (let xx = 0; xx < W; xx++) {
    const i = y * W + xx, k = i * 4; if (D[k + 3] === 0) continue;
    const u = xx / PX, v = y / PX;
    const mott = fbm(u / 38 + s, v / 38, 3) - 0.5;              // cloudy pigment density
    const wob = (vn(u / 24 + s, v / 24) - 0.5) * 2.4;
    const brush = fbm(u / 3.2 + wob, v / 11 + s, 2) - 0.5;        // soft directional strokes
    const brush2 = fbm(u / 9 + s * 2, v / 3.4 + wob, 2) - 0.5;    // cross strokes, weaker
    const grain = hsh(xx, y, seed) - 0.5;
    // pooled pigment at the boundary, slightly lighter just inside (wash pulled back)
    const pool = eb[i] * 0.16 - Math.max(0, ew[i] - eb[i]) * 0.05;
    const kk = 1 + amt * (mott * 0.09 + brush * 0.03 + brush2 * 0.014 + grain * 0.02 - pool);
    const hueJ = amt * (vn(u / 60 + 7, v / 60 + s) - 0.5) * 0.04;
    D[k] = Math.max(0, Math.min(255, D[k] * kk * (1 + hueJ)));
    D[k + 1] = Math.max(0, Math.min(255, D[k + 1] * kk));
    D[k + 2] = Math.max(0, Math.min(255, D[k + 2] * kk * (1 - hueJ)));
  }
  x.putImageData(img, 0, 0);
}

/* die-cut: stock-colour border of `margin` u around solids and `thinMargin` u around thin parts.
   The alpha edge is the cut line: hard, 1 px antialiased. */
export function dieCut(p, { margin = 4, thinMargin = 0.9, stock = '#F3E9D2' } = {}) {
  const W = p.W, H = p.H;
  const aT = alphaOf(p.thin), aA = alphaOf(p.A), aS = aA.map((v, i) => v * (1 - aT[i]));
  const dS = distanceField(aS, W, H, 0.5), dT = distanceField(aT, W, H, 0.5), dA = distanceField(aA, W, H, 0.5);
  const mS = margin * PX, mT = thinMargin * PX;
  const cut = new Float32Array(W * H);
  for (let i = 0; i < W * H; i++) {
    const c1 = cl(mS + 0.5 - dS[i]), c2 = cl(mT + 0.5 - dT[i]), c3 = cl(0.5 - dA[i] + 0.25);
    cut[i] = Math.max(c1, c2, c3, aA[i]);
  }
  // compose: stock card everywhere inside the cut, art on top
  const out = mk(W, H), o = out.getContext('2d');
  const id = o.createImageData(W, H), D = id.data, [sr, sg, sb] = hex(stock);
  const art = p.A.getContext('2d').getImageData(0, 0, W, H).data;
  for (let i = 0; i < W * H; i++) {
    const k = i * 4, aa = art[k + 3] / 255, c = cut[i];
    D[k] = art[k] * aa + sr * (1 - aa); D[k + 1] = art[k + 1] * aa + sg * (1 - aa); D[k + 2] = art[k + 2] * aa + sb * (1 - aa);
    D[k + 3] = Math.round(c * 255);
  }
  o.putImageData(id, 0, 0);
  p.cutAlpha = cut;
  return out;
}

export function ensureDir(d) { fs.mkdirSync(d, { recursive: true }); }
export function savePNG(c, file) { ensureDir(path.dirname(file)); fs.writeFileSync(file, c.toBuffer('image/png')); }
export function imageDataCanvas(W, H, fn) {
  const c = mk(W, H), x = c.getContext('2d'), id = x.createImageData(W, H), D = id.data;
  fn(D, W, H); x.putImageData(id, 0, 0); return c;
}
