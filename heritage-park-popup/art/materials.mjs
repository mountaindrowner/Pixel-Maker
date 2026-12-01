// Tileable PBR materials (spec §5.5): paper, walnut, linen, page edge, wax.
import { mk, rng, hsh, cl, lerp, imageDataCanvas } from './lib.mjs';
import { heightToNormal } from './book.mjs';

// periodic value noise with independent periods (in lattice cells) per axis
function vnp(x, y, Px, Py, s = 0) {
  let xi = Math.floor(x), yi = Math.floor(y);
  const xf = x - xi, yf = y - yi, u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  const x0 = ((xi % Px) + Px) % Px, y0 = ((yi % Py) + Py) % Py, x1 = (x0 + 1) % Px, y1 = (y0 + 1) % Py;
  const a = hsh(x0, y0, s), b = hsh(x1, y0, s), c = hsh(x0, y1, s), d = hsh(x1, y1, s);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
// fbm over a tile of T units with base cell size `cell` u (periodic)
function fbmT(u, v, T, cellX, cellY, oct, s) {
  let sum = 0, amp = 0.5, norm = 0;
  let Px = Math.max(1, Math.round(T / cellX)), Py = Math.max(1, Math.round(T / cellY));
  for (let o = 0; o < oct; o++) { sum += amp * vnp(u / T * Px, v / T * Py, Px, Py, s + o * 17); norm += amp; Px *= 2; Py *= 2; amp *= 0.5; }
  return sum / norm;
}
function strokesWrapped(N, count, seed, fn) {
  const c = mk(N, N), x = c.getContext('2d'); x.fillStyle = '#000'; x.fillRect(0, 0, N, N); x.lineCap = 'round';
  const r = rng(seed);
  for (let i = 0; i < count; i++) { const o = fn(r); x.strokeStyle = o.col; x.globalAlpha = o.alpha; x.lineWidth = o.w; for (const ox of [-N, 0, N]) for (const oy of [-N, 0, N]) { x.beginPath(); x.moveTo(o.x + ox, o.y + oy); x.quadraticCurveTo(o.cx + ox, o.cy + oy, o.ex + ox, o.ey + oy); x.stroke(); } }
  const d = x.getImageData(0, 0, N, N).data, out = new Float32Array(N * N); for (let i = 0; i < N * N; i++) out[i] = d[i * 4] / 255; return out;
}

/* ---------- uncoated cardstock: 2048² covering 360 u ---------- */
export function paper() {
  const N = 2048, T = 360, S = N / T;
  const fib = strokesWrapped(N, 2600, 91, (r) => { const x = r() * N, y = r() * N, a = r() * Math.PI * 2, l = (4 + r() * 16) * S, b = (r() - 0.5) * l * 0.6; return { x, y, cx: x + Math.cos(a) * l * 0.5 - Math.sin(a) * b, cy: y + Math.sin(a) * l * 0.5 + Math.cos(a) * b, ex: x + Math.cos(a) * l, ey: y + Math.sin(a) * l, w: (0.25 + r() * 0.4) * S, alpha: 0.25 + r() * 0.45, col: '#fff' }; });
  const h = new Float32Array(N * N), form = new Float32Array(N * N);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const u = x / S, v = y / S, i = y * N + x;
    const tooth = fbmT(u, v, T, 2.4, 2.4, 3, 1), mid = fbmT(u, v, T, 8, 8, 2, 2), fm = fbmT(u, v, T, 30, 30, 3, 3);
    form[i] = fm;
    h[i] = tooth * 0.75 + mid * 0.3 + fm * 0.25 + fib[i] * 0.5 + (hsh(x, y, 7) - 0.5) * 0.1;
  }
  const normal = heightToNormal(h.map((v) => v * 0.55), N, N, S, 1, true);
  const rough = imageDataCanvas(N, N, (D) => { for (let i = 0; i < N * N; i++) { const r = cl(0.88 + (h[i] - 0.85) * 0.12 - fib[i] * 0.06) * 255; D[i * 4] = D[i * 4 + 1] = D[i * 4 + 2] = r; D[i * 4 + 3] = 255; } });
  // detail (multiply, mean ≈ .96): formation clouds, darker fibres, rare flecks, faint blue/red fibres
  const detail = imageDataCanvas(N, N, (D) => {
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const i = y * N + x, k = 1 - 0.07 * form[i] - 0.025 * (h[i] - 0.6) - (hsh(x, y, 11) - 0.5) * 0.02;
      D[i * 4] = 251 * k; D[i * 4 + 1] = 246 * k; D[i * 4 + 2] = 236 * k; D[i * 4 + 3] = 255;
    }
  });
  const dx = detail.getContext('2d'), r = rng(19);
  dx.globalCompositeOperation = 'multiply'; dx.lineCap = 'round';
  for (let i = 0; i < 700; i++) { const x = r() * N, y = r() * N, a = r() * 7, l = (4 + r() * 14) * S; dx.strokeStyle = 'rgb(160,140,110)'; dx.globalAlpha = 0.12 + r() * 0.14; dx.lineWidth = (0.2 + r() * 0.25) * S; for (const ox of [-N, 0, N]) for (const oy of [-N, 0, N]) { dx.beginPath(); dx.moveTo(x + ox, y + oy); dx.quadraticCurveTo(x + ox + Math.cos(a) * l * 0.5 + 6, y + oy + Math.sin(a) * l * 0.5, x + ox + Math.cos(a) * l, y + oy + Math.sin(a) * l); dx.stroke(); } }
  dx.globalCompositeOperation = 'source-over';
  for (let i = 0; i < 18; i++) { const x = r() * N, y = r() * N, a = r() * 7, l = (6 + r() * 10) * S; dx.strokeStyle = r() < 0.5 ? 'rgb(120,140,200)' : 'rgb(205,120,120)'; dx.globalAlpha = 0.25; dx.lineWidth = 0.3 * S; dx.beginPath(); dx.moveTo(x, y); dx.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); dx.stroke(); }
  for (let i = 0; i < 90; i++) { dx.globalAlpha = 0.25 + r() * 0.45; dx.fillStyle = r() < 0.7 ? '#5a4a3a' : '#8a7a62'; dx.beginPath(); dx.ellipse(r() * N, r() * N, (0.2 + r() * 0.5) * S, (0.15 + r() * 0.35) * S, r() * 3, 0, 7); dx.fill(); }
  dx.globalAlpha = 1;
  return { normal, rough, detail };
}

/* ---------- waxed walnut planks: 4096² covering 1472 u (32 planks of 46 u) ---------- */
export function wood(N = 4096) {
  const T = 1472, S = N / T, PW = 46, NP = T / PW;
  const h = new Float32Array(N * N);
  const alb = imageDataCanvas(N, N, (D) => {
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const u = x / S, v = y / S, pk = Math.floor(u / PW), lu = u - pk * PW, sd = pk * 17;
      const tone = 0.78 + 0.36 * hsh(pk, 3);
      const wob = fbmT(u * 0.3, v, T, 46 * 0.3 * 6, 260, 2, sd) * 30 + fbmT(u, v, T, 8, 70, 1, sd + 5) * 4;
      const ctr = PW * (0.3 + 0.4 * hsh(pk, 5));
      const cath = Math.abs(lu - ctr) * (1 + 0.8 * fbmT(u, v, T, 1472, 300, 1, sd + 4));
      const g = (cath * 0.55 + wob + pk * 29) * 0.11 + fbmT(u, v, T, 1472, 500, 1, sd) * 1.6, rr = g - Math.floor(g);
      const late = rr < 0.66 ? 0 : rr < 0.82 ? (rr - 0.66) / 0.16 : 1 - (rr - 0.82) / 0.18 * 0.7;
      const fib = fbmT(u, v, T, 2.4, 60, 2, sd + 9) * 0.6 + fbmT(u, v, T, 0.8, 18, 1, sd + 11) * 0.4;
      const blot = fbmT(u, v, T, 90, 300, 2, sd + 13);
      // butt joint per plank at a random position (periodic in v)
      const jy = hsh(pk, 9) * T, dj = Math.abs(((v - jy + T * 1.5) % T) - T / 2);
      const k = 0.5 * late + 0.17 * fib + 0.33 * blot;
      let R = lerp(150, 58, k) * tone, G = lerp(95, 33, k) * tone, B = lerp(56, 18, k) * tone;
      let s = 1, hh = 0;
      if (lu < 0.9 || lu > PW - 0.9) { s = 0.35; hh = -1.2; } else if (lu < 1.8 || lu > PW - 1.8) { s = 0.8; hh = -0.4; }
      if (dj < 0.5) { s *= 0.45; hh = -1; }
      const i = y * N + x, k4 = i * 4;
      D[k4] = R * s; D[k4 + 1] = G * s; D[k4 + 2] = B * s; D[k4 + 3] = 255;
      h[i] = hh + late * 0.05 + fib * 0.04 + (lu < 2.5 ? -0.1 * (1 - lu / 2.5) : 0) + (lu > PW - 2.5 ? -0.1 * (1 - (PW - lu) / 2.5) : 0);
    }
  });
  const normal = heightToNormal(h, N, N, S, 1, true);
  const rough = imageDataCanvas(N, N, (D) => {
    const d = alb.getContext('2d').getImageData(0, 0, N, N).data;
    for (let i = 0; i < N * N; i++) { const l = d[i * 4] / 150; const r = cl(0.36 + (1 - l) * 0.22 + (h[i] < -0.3 ? 0.3 : 0) + (hsh(i % N, (i / N) | 0, 2) - 0.5) * 0.05) * 255; D[i * 4] = D[i * 4 + 1] = D[i * 4 + 2] = r; D[i * 4 + 3] = 255; }
  });
  return { albedo: alb, normal, rough };
}

/* ---------- linen book cloth: 1024² covering 92 u (weave period 2.3 u) ---------- */
export function linen() {
  const N = 1024, T = 92, S = N / T, P = 2.3 * S;
  const h = new Float32Array(N * N);
  const albedo = imageDataCanvas(N, N, (D) => {
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const cx = Math.floor(x / P), cy = Math.floor(y / P), o = (cx + cy) & 1, fx = (x % P) / P, fy = (y % P) / P;
      const w = o ? Math.sin(Math.PI * fx) * 0.8 + 0.2 * Math.sin(Math.PI * fy) : Math.sin(Math.PI * fy) * 0.8 + 0.2 * Math.sin(Math.PI * fx);
      const slub = fbmT(x / S, y / S, T, o ? 0.6 : 14, o ? 14 : 0.6, 2, 3);
      const i = y * N + x; h[i] = w * 0.25 + slub * 0.05;
      const k = (0.82 + 0.22 * w) * (0.9 + 0.2 * slub) * (0.94 + 0.12 * fbmT(x / S, y / S, T, 23, 23, 2, 9));
      D[i * 4] = 126 * k; D[i * 4 + 1] = 20 * k; D[i * 4 + 2] = 36 * k; D[i * 4 + 3] = 255;
    }
  });
  return { albedo, normal: heightToNormal(h, N, N, S, 1, true) };
}

/* ---------- stacked page edges: 512 × 64 (8 u tall), lines every 1.5 u ---------- */
export function pageEdge() {
  const W = 512, H = 64, S = 8;
  return imageDataCanvas(W, H, (D) => {
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const v = y / S, ph = (v % 1.5) / 1.5, line = ph > 0.78 ? 0.72 : ph > 0.7 ? 0.86 : 1, n = 0.95 + 0.08 * hsh(x >> 3, Math.floor(v / 1.5), 1);
      const i = (y * W + x) * 4; D[i] = 243 * line * n; D[i + 1] = 233 * line * n; D[i + 2] = 210 * line * n; D[i + 3] = 255;
    }
  });
}

/* ---------- ivory pillar wax: 1024² covering 120 u, drips + vertical streaks ---------- */
export function wax() {
  const N = 1024, T = 120, S = N / T, r = rng(29);
  const drips = []; for (let i = 0; i < 9; i++) drips.push([r() * T, 4 + r() * 24, 2.2 + r() * 2.6]);
  const h = new Float32Array(N * N);
  const albedo = imageDataCanvas(N, N, (D) => {
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const u = x / S, v = y / S, streak = fbmT(u, v, T, 1.6, 40, 3, 4), mott = fbmT(u, v, T, 12, 12, 3, 5);
      let dr = 0; for (const [dx, len, w] of drips) { let du = Math.abs(u - dx); du = Math.min(du, T - du); const tip = len + 2.4 * vnp(u, 0, 64, 1, 8); if (v < tip) { const ww = w * (1 - 0.35 * v / tip); dr = Math.max(dr, cl(1 - (du / ww) ** 2)); } else if (v < tip + w) { const dd = Math.hypot(du, v - tip); dr = Math.max(dr, cl(1 - (dd / w) ** 2)); } }
      const i = y * N + x; h[i] = streak * 0.15 + mott * 0.1 + Math.sqrt(dr) * 0.9;
      const k = 0.92 + 0.08 * mott + 0.04 * streak + dr * 0.04;
      D[i * 4] = 239 * k; D[i * 4 + 1] = 226 * k; D[i * 4 + 2] = 198 * k; D[i * 4 + 3] = 255;
    }
  });
  return { albedo, normal: heightToNormal(h, N, N, S, 1, true) };
}
