// Page spread, card back and the cloth cover maps (spec §5.3 card back, §5.4).
import {
  mk, PX, rng, vn, fbm, cl, lerp, hsh, hex, alphaOf, boxBlur, gouache, fillPath, strokePath, ellipse, rect,
  linGrad, radGrad, star4, starN, Path2D, FT, FC, FI, imageDataCanvas,
} from './lib.mjs';

const flake = (x, cx, cy, r, col, w) => {
  x.save(); x.strokeStyle = col; x.lineWidth = w; x.lineCap = 'round';
  for (let i = 0; i < 6; i++) {
    const a = i * Math.PI / 3, c = Math.cos(a), s = Math.sin(a), p = (k, o) => [cx + c * r * k - s * r * o, cy + s * r * k + c * r * o];
    x.beginPath(); x.moveTo(cx, cy); x.lineTo(...p(1, 0)); x.moveTo(...p(0.55, 0)); x.lineTo(...p(0.8, 0.22)); x.moveTo(...p(0.55, 0)); x.lineTo(...p(0.8, -0.22)); x.stroke();
  }
  x.restore();
};

/* ---------------- page spread 1000 × 640 u ---------------- */
export function pageSpread() {
  const W = 1000, H = 640, c = mk(W * PX, H * PX), x = c.getContext('2d'); x.scale(PX, PX);
  const r = rng(5);
  rect(x, 0, 0, W, H, '#F3E9D2');
  const ground = new Path2D(); ground.roundRect(14, 14, W - 28, H - 28, 4);
  x.fillStyle = linGrad(x, 0, 14, 0, H - 14, [[0, '#7486BD'], [0.5, '#B6C4E4'], [1, '#EEF2FA']]); x.fill(ground);
  x.save(); x.clip(ground);
  // painted snowfield: soft drifts and blue shadow scallops
  for (let i = 0; i < 160; i++) { const cx = r() * W, cy = 20 + r() * (H - 40), t = cy / H; ellipse(x, cx, cy, 30 + r() * 80, 6 + r() * 12 * t, `rgba(255,255,255,${(0.03 + r() * 0.06 * t).toFixed(3)})`); }
  for (let i = 0; i < 70; i++) { const cx = r() * W, cy = 40 + r() * (H - 60), t = cy / H; ellipse(x, cx, cy, 24 + r() * 60, 5 + r() * 8 * t, `rgba(90,110,170,${(0.02 + r() * 0.035).toFixed(3)})`); }
  // brick-paver path from the reader to the church door (the real site is red pavers)
  const path = 'M426,626C462,548 480,470 485,392L515,392C520,470 538,548 574,626Z';
  const pp = new Path2D(path);
  fillPath(x, pp, linGrad(x, 0, 392, 0, 626, [[0, '#9F7A78'], [1, '#B98472']]));
  x.save(); x.clip(pp);
  let y = 392, row = 0;
  while (y < 626) {
    const t = (y - 392) / 234, ch = lerp(2.6, 9, t), half = lerp(15, 74, t) + 2, bw = ch * 1.9, off = (row % 2) * bw / 2;
    for (let bx = 500 - half - bw + off; bx < 500 + half; bx += bw) {
      const tone = 0.88 + r() * 0.24, col = [158 * tone, 92 * tone, 78 * tone].map((v) => v | 0);
      x.beginPath(); x.roundRect(bx + ch * 0.08, y + ch * 0.08, bw - ch * 0.16, ch - ch * 0.16, ch * 0.18); x.fillStyle = `rgb(${col})`; x.fill();
      if (r() < 0.22) { x.beginPath(); x.ellipse(bx + bw * (0.2 + r() * 0.6), y + ch * 0.45, bw * (0.08 + r() * 0.14), ch * 0.18, 0, 0, 7); x.fillStyle = 'rgba(240,244,252,.6)'; x.fill(); }
    }
    y += ch; row++;
  }
  x.restore();
  // snow drifting over the path edges
  for (let i = 0; i < 40; i++) { const yy = 400 + r() * 220, t = (yy - 392) / 234, w = lerp(15, 74, t); for (const sg of [-1, 1]) ellipse(x, 500 + sg * (w + (r() - 0.1) * 5), yy, 5 + r() * 9, 1.6 + r() * 1.8, 'rgba(240,244,252,.85)'); }
  // a trail of small footprints and paw prints in the snow
  for (let i = 0; i < 14; i++) { const t = i / 13, yy = lerp(620, 470, t), xx = lerp(600, 548, t) + (i % 2 ? 4 : -4); ellipse(x, xx, yy, 2.2, 4.2, 'rgba(110,126,170,.35)', 0.15); }
  for (let i = 0; i < 10; i++) { const t = i / 9, yy = lerp(615, 500, t), xx = lerp(380, 440, t) + (i % 2 ? 3 : -3); [[0, 0, 1.4], [-1.6, -2, 0.7], [0, -2.6, 0.7], [1.6, -2, 0.7]].forEach(([dx, dy, rr]) => ellipse(x, xx + dx, yy + dy, rr, rr, 'rgba(110,126,170,.32)')); }
  // faint printed snowflakes
  for (let i = 0; i < 40; i++) flake(x, 30 + r() * 940, 40 + r() * 570, 4 + r() * 6, 'rgba(255,255,255,.5)', 1.1);
  // snow drifts at the bottom corners
  [[80, 616, 140, 22], [920, 616, 140, 22], [300, 628, 150, 12], [700, 628, 150, 12]].forEach(([cx, cy, a, b]) => ellipse(x, cx, cy, a, b, 'rgba(255,255,255,.72)'));
  x.restore();
  // thin gold rule 26 u inside the edge
  x.beginPath(); x.roundRect(26, 26, W - 52, H - 52, 3); x.strokeStyle = 'rgba(201,163,90,.6)'; x.lineWidth = 1.5; x.stroke();
  x.beginPath(); x.roundRect(30, 30, W - 60, H - 60, 2); x.strokeStyle = 'rgba(201,163,90,.35)'; x.lineWidth = 0.6; x.stroke();
  gouache(c, 9, 0.7);
  return c;
}

/* ---------------- card back: tileable, 1024² covering 184 u ---------------- */
export function cardBack() {
  const N = 1024, U = 184, s = N / U, c = mk(N, N), x = c.getContext('2d');
  x.fillStyle = '#F1EBDE'; x.fillRect(0, 0, N, N);
  x.scale(s, s);
  for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) for (const [ox, oy] of [[0, 0], [-U, 0], [0, -U], [-U, -U], [U, 0], [0, U]]) {
    const cx = 12 + i * 46 + (j % 2) * 23 + ox, cy = 12 + j * 46 + oy;
    flake(x, cx, cy, j % 2 ? 4 : 5, 'rgba(110,130,175,.35)', 0.9);
  }
  return c;
}

/* ---------------- cover maps 508 × 656 u ---------------- */
export function coverMaps() {
  const S = PX, W = 508 * S, H = 656 * S;
  const foil = mk(W, H), f = foil.getContext('2d'); f.scale(S, S); f.fillStyle = f.strokeStyle = '#fff'; f.lineCap = 'round'; f.lineJoin = 'round';
  f.fillStyle = '#000'; f.fillRect(0, 0, 508, 656); f.fillStyle = '#fff';
  f.lineWidth = 3; f.strokeRect(54, 42, 414, 572); f.lineWidth = 1.3; f.strokeRect(66, 54, 390, 548);
  [[66, 54, 1, 1], [456, 54, -1, 1], [66, 602, 1, -1], [456, 602, -1, -1]].forEach(([a, b, sx, sy]) => { f.save(); f.translate(a, b); f.scale(sx, sy); f.lineWidth = 1.9; f.stroke(new Path2D('M6,40C6,18 18,6 40,6M14,52C14,26 26,14 52,14')); f.fill(new Path2D(star4(16, 16, 9, 2.5))); f.restore(); });
  f.lineWidth = 1.6; f.beginPath(); f.arc(261, 196, 74, 0, Math.PI * 2); f.stroke();
  f.lineWidth = 4.2;
  for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3, c = Math.cos(a), n = Math.sin(a), p = (k, o) => [261 + c * 58 * k - n * 58 * o, 196 + n * 58 * k + c * 58 * o]; f.beginPath(); f.moveTo(261, 196); f.lineTo(...p(1, 0)); f.moveTo(...p(0.55, 0)); f.lineTo(...p(0.8, 0.22)); f.moveTo(...p(0.55, 0)); f.lineTo(...p(0.8, -0.22)); f.stroke(); }
  f.fill(new Path2D(star4(261, 196, 16, 5)));
  f.textAlign = 'center'; f.font = `700 52px ${FT}`; f.fillText('Christmas', 261, 352);
  f.font = `italic 600 31px ${FI}`; f.fillText('at', 261, 396);
  f.font = `700 35px ${FC}`; f.letterSpacing = '1.5px'; f.fillText('Heritage Park', 261, 446); f.letterSpacing = '0px';
  f.save(); f.translate(261, 505); f.lineWidth = 1.6; f.stroke(new Path2D('M-110,0H-22M22,0H110M-22,0C-14,-10 -6,-10 0,0C6,-10 14,-10 22,0C14,10 6,10 0,0C-6,10 -14,10 -22,0Z')); f.fill(new Path2D(star4(0, 0, 7, 2.2))); [-118, 118].forEach((a) => { f.beginPath(); f.arc(a, 0, 3, 0, 7); f.fill(); }); f.restore();
  for (let i = 0; i < 5; i++) f.fill(new Path2D(starN(181 + i * 40, 560, 5.5, 2.4)));
  const lum = (c) => { const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data, o = new Float32Array(c.width * c.height); for (let i = 0; i < o.length; i++) o[i] = d[i * 4] / 255; return o; };
  const Fs = lum(foil), Fb = boxBlur(Fs.slice(), W, H, Math.max(1, Math.round(1.1 * S)));
  const raised = new Float32Array(W * H), groove = new Float32Array(W * H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const u = x / S, v = y / S; raised[y * W + x] = u >= 74 && u <= 448 && v >= 62 && v <= 594 ? 1 : 0; groove[y * W + x] = u >= 33 && u <= 38 ? 1 : 0; }
  boxBlur(raised, W, H, Math.round(9 * S)); boxBlur(groove, W, H, Math.round(1.6 * S));
  // height in design units
  const h = new Float32Array(W * H), P = 2.3 * S;
  const weave = (x, y) => { const cx = Math.floor(x / P), cy = Math.floor(y / P), o = (cx + cy) & 1, fx = (x % P) / P, fy = (y % P) / P; return o ? Math.sin(Math.PI * fx) * 0.8 + 0.2 * Math.sin(Math.PI * fy) : Math.sin(Math.PI * fy) * 0.8 + 0.2 * Math.sin(Math.PI * fx); };
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = y * W + x, u = x / S, v = y / S;
    h[i] = (weave(x, y) * 0.16 + (vn(u * 0.9, v * 0.06) - 0.5) * 0.08) * (1 - Fs[i] * 0.9) - Fb[i] * 0.9 + raised[i] * 1.6 - groove[i] * 1.4;
  }
  const albedo = imageDataCanvas(W, H, (D) => {
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const i = y * W + x, u = x / S, v = y / S;
      const mott = fbm(u * 0.025, v * 0.025, 3), thread = (hsh(x >> 1, y >> 1, 3) - 0.5) * 0.08 + (weave(x, y) - 0.5) * 0.12;
      const dE = Math.min(u, v, 508 - u, 656 - v), dC = Math.min(Math.hypot(508 - u, v), Math.hypot(508 - u, 656 - v));
      let wear = cl((5 - dE) / 5) * (0.45 + 0.55 * vn(u * 0.15, v * 0.15)) + cl((26 - dC) / 26) ** 1.5 * 0.9; wear = cl(wear);
      let k = (0.9 + 0.2 * mott) * (1 + thread);
      let R = lerp(132, 168, wear) * k, G = lerp(20, 80, wear) * k, B = lerp(38, 82, wear) * k;
      if (dC < 5) { const b = cl((5 - dC) / 5); R = lerp(R, 92, b); G = lerp(G, 78, b); B = lerp(B, 66, b); }
      const a = Fs[i];
      if (a > 0) { const spk = 0.92 + 0.16 * hsh(x, y, 9); R = lerp(R, 217 * spk, a); G = lerp(G, 168 * spk, a); B = lerp(B, 82 * spk, a); }
      const k4 = i * 4; D[k4] = R; D[k4 + 1] = G; D[k4 + 2] = B; D[k4 + 3] = 255;
    }
  });
  const normal = heightToNormal(h, W, H, S, 1.0);
  const rough = imageDataCanvas(W, H, (D) => { for (let i = 0; i < W * H; i++) { const r = lerp(0.85 + (hsh(i % W, (i / W) | 0, 4) - 0.5) * 0.06, 0.28, Fs[i]) * 255; D[i * 4] = D[i * 4 + 1] = D[i * 4 + 2] = r; D[i * 4 + 3] = 255; } });
  const hmap = imageDataCanvas(W, H, (D) => { for (let i = 0; i < W * H; i++) { const v = cl((h[i] + 1.5) / 3.5) * 255; D[i * 4] = D[i * 4 + 1] = D[i * 4 + 2] = v; D[i * 4 + 3] = 255; } });
  return { albedo, foil, height: hmap, normal, rough };
}

// tangent-space normal map (OpenGL convention: +G = up in the image), height in u, S px per u
export function heightToNormal(h, W, H, S, strength = 1, wrap = false) {
  return imageDataCanvas(W, H, (D) => {
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const xm = wrap ? (x + W - 1) % W : Math.max(0, x - 1), xp = wrap ? (x + 1) % W : Math.min(W - 1, x + 1);
      const ym = wrap ? (y + H - 1) % H : Math.max(0, y - 1), yp = wrap ? (y + 1) % H : Math.min(H - 1, y + 1);
      const dx = (h[y * W + xp] - h[y * W + xm]) * S / 2 * strength, dy = (h[yp * W + x] - h[ym * W + x]) * S / 2 * strength;
      const nx = -dx, ny = dy, l = Math.hypot(nx, ny, 1), k = (y * W + x) * 4;
      D[k] = (nx / l * 0.5 + 0.5) * 255; D[k + 1] = (ny / l * 0.5 + 0.5) * 255; D[k + 2] = (1 / l * 0.5 + 0.5) * 255; D[k + 3] = 255;
    }
  });
}
