// Spreads 2 and 3: the Christmas Market close-up and the food trucks.
import { Piece, Path2D, rng, lerp, linGrad, radGrad, fillPath, strokePath, ellipse, rect, rrect, star4, starN, FT, FC, FI, mk, PX, gouache } from './lib.mjs';
import { snowbank, thin, GOLD, GOLD_HI, GOLD_SH, SNOW, SNOW_SH, WARM, CRIM, PINE, NAVY } from './pieces.mjs';

const SKIN = ['#F1C9A5', '#D9A47C', '#B9805A', '#8D5A3B', '#E8B994'];
const HAIR = ['#2A1A12', '#4A2C1A', '#1A1412', '#7A4A26', '#C8A060'];

/* ---------------- shared: an arched night sky backdrop ---------------- */
function nightArch(p, W, H, seed, extras = () => {}) {
  const a = p.a, r = rng(seed);
  const arch = new Path2D(`M8,${H}L8,128C112,46 262,12 ${W / 2},12C${W - 262},12 ${W - 112},46 ${W - 8},128L${W - 8},${H}Z`);
  fillPath(a, arch, linGrad(a, 0, 12, 0, H - 60, [[0, '#060C24'], [0.45, '#14215A'], [0.75, '#2B3477'], [1, '#76506E']]));
  a.save(); a.clip(arch);
  ellipse(a, W / 2, H - 50, W * 0.55, 90, 'rgba(150,96,120,.18)');
  let n = 0; while (n < 80) { const x = 26 + r() * (W - 52), y = 30 + r() * 200; if (y < 12 + ((x - W / 2) / (W / 2 - 10)) ** 2 * 116 + 10) continue; n++; const rr = 0.5 + r() ** 2 * 1.4; if (r() < 0.45) p.light(x, y, rr, '#FFFFFF', { strength: 0.5 + r() * 0.5 }); else ellipse(a, x, y, rr, rr, '#E8EEFF'); }
  [[120, 110, 6], [W - 150, 90, 5], [W / 2 + 160, 150, 4.5]].forEach(([x, y, s]) => p.light(x, y, s * 0.5, '#FFF8E8', { shape: star4(x, y, s * 2.1, s * 0.32), strength: 0.9 }));
  extras(a, r);
  a.restore();
}
function canopyLine(p, x0, x1, y0, sag, step, cols) {
  const a = p.a, yAt = (x) => { const t = (x - x0) / (x1 - x0); return y0 + 4 * sag * t * (1 - t); };
  let d = `M${x0},${y0}`; for (let i = 1; i <= 60; i++) { const x = lerp(x0, x1, i / 60); d += `L${x.toFixed(1)},${yAt(x).toFixed(1)}`; }
  thin(p, (c) => strokePath(c, d, '#1B1A24', 1.3));
  let k = 0; for (let x = x0 + step / 2; x < x1; x += step, k++) { const y = yAt(x); thin(p, (c) => ellipse(c, x, y + 3, 2.3, 2.3, cols[k % cols.length])); p.light(x, y + 3, 2.3, cols[k % cols.length]); }
}

/* ---------------- shared: a happy shopper in a winter coat ---------------- */
function figure(p, x, B, H, o = {}) {
  const a = p.a, k = H / 120, kid = H < 85;
  const headR = (kid ? 11.5 : 9.5) * k * (kid ? 0.86 : 1), hy = B - H + headR;
  const sh = hy + headR + 3 * k, hip = B - H * 0.42, coatEnd = B - H * (kid ? 0.3 : 0.25), sw = (kid ? 12 : 15) * k * (o.w ?? 1);
  const coat = o.coat ?? '#B3202E', pants = o.pants ?? '#25304F', skin = o.skin ?? SKIN[0], hair = o.hair ?? HAIR[0];
  // legs + boots
  for (const s of [-1, 1]) { rrect(a, x + s * sw * 0.42 - 4 * k, hip, 8 * k, B - hip - 3 * k, 3 * k, pants); rrect(a, x + s * sw * 0.42 - 5 * k + s * 1.5 * k, B - 5 * k, 10 * k, 5 * k, 2 * k, '#2A1A12'); }
  // arms (behind the coat when down)
  const arm = (s, mode) => {
    const ax = x + s * sw * 0.88, ay = sh + 4 * k;
    let hx = ax + s * 4 * k, hy2 = hip + 4 * k;
    if (mode === 'up') { hx = ax + s * 10 * k; hy2 = sh - 24 * k; }
    if (mode === 'out') { hx = ax + s * 22 * k; hy2 = sh + 16 * k; }
    if (mode === 'hold') { hx = x + s * sw * 0.3; hy2 = sh + 22 * k; }
    strokePath(a, `M${ax},${ay}L${hx},${hy2}`, o.sleeve ?? coat, 7.5 * k);
    ellipse(a, hx, hy2, 3.4 * k, 3.4 * k, o.glove ?? skin);
    return [hx, hy2];
  };
  const hL = arm(-1, o.armL ?? 'down'), hR = arm(1, o.armR ?? 'down');
  // coat
  fillPath(a, `M${x - sw},${sh + 6 * k}Q${x - sw},${sh} ${x - sw * 0.5},${sh - 1 * k}L${x + sw * 0.5},${sh - 1 * k}Q${x + sw},${sh} ${x + sw},${sh + 6 * k}L${x + sw * 1.12},${coatEnd}L${x - sw * 1.12},${coatEnd}Z`, coat);
  strokePath(a, `M${x},${sh + 2 * k}V${coatEnd}`, 'rgba(0,0,0,.18)', 1 * k);
  for (let i = 0; i < 3; i++) ellipse(a, x + 3 * k, sh + (10 + i * 10) * k, 1.3 * k, 1.3 * k, 'rgba(0,0,0,.35)');
  if (o.scarf) { rrect(a, x - sw * 0.6, sh - 3 * k, sw * 1.2, 6 * k, 3 * k, o.scarf); rrect(a, x + sw * 0.2, sh, 5 * k, 18 * k, 2 * k, o.scarf); }
  // head, hair, face
  ellipse(a, x, hy, headR * 0.9, headR, skin);
  fillPath(a, `M${x - headR * 0.95},${hy - headR * 0.05}C${x - headR},${hy - headR * 1.25} ${x + headR},${hy - headR * 1.25} ${x + headR * 0.95},${hy - headR * 0.05}C${x + headR * 0.5},${hy - headR * 0.55} ${x - headR * 0.5},${hy - headR * 0.55} ${x - headR * 0.95},${hy - headR * 0.05}Z`, hair);
  if (o.longHair) fillPath(a, `M${x - headR * 0.95},${hy - headR * 0.1}Q${x - headR * 1.25},${hy + headR * 1.4} ${x - headR * 0.4},${hy + headR * 1.5}L${x - headR * 0.7},${hy}Z M${x + headR * 0.95},${hy - headR * 0.1}Q${x + headR * 1.25},${hy + headR * 1.4} ${x + headR * 0.4},${hy + headR * 1.5}L${x + headR * 0.7},${hy}Z`, hair);
  ellipse(a, x - headR * 0.34, hy + headR * 0.05, 1.1 * k, 1.3 * k, '#2A1A12'); ellipse(a, x + headR * 0.34, hy + headR * 0.05, 1.1 * k, 1.3 * k, '#2A1A12');
  strokePath(a, `M${x - headR * 0.32},${hy + headR * 0.38}Q${x},${hy + headR * 0.68} ${x + headR * 0.32},${hy + headR * 0.38}`, '#6E2A1A', 1.1 * k);
  ellipse(a, x - headR * 0.55, hy + headR * 0.35, 2 * k, 1.3 * k, 'rgba(230,90,90,.35)'); ellipse(a, x + headR * 0.55, hy + headR * 0.35, 2 * k, 1.3 * k, 'rgba(230,90,90,.35)');
  const hc = o.hatCol ?? '#E8EEF8';
  if (o.hat === 'beanie' || o.hat === 'pom') { fillPath(a, `M${x - headR * 1.02},${hy - headR * 0.2}C${x - headR * 1.05},${hy - headR * 1.6} ${x + headR * 1.05},${hy - headR * 1.6} ${x + headR * 1.02},${hy - headR * 0.2}Z`, hc); rect(a, x - headR * 1.05, hy - headR * 0.45, headR * 2.1, headR * 0.35, 'rgba(255,255,255,.35)'); if (o.hat === 'pom') ellipse(a, x, hy - headR * 1.4, headR * 0.42, headR * 0.42, '#FFFFFF'); }
  if (o.hat === 'santa') { fillPath(a, `M${x - headR * 1.05},${hy - headR * 0.3}Q${x - headR * 0.1},${hy - headR * 2.5} ${x + headR * 1.9},${hy - headR * 0.8}L${x + headR * 1.05},${hy - headR * 0.3}Z`, '#C8202E'); rrect(a, x - headR * 1.1, hy - headR * 0.55, headR * 2.2, headR * 0.4, headR * 0.2, '#FFFFFF'); ellipse(a, x + headR * 2, hy - headR * 0.8, headR * 0.35, headR * 0.35, '#FFFFFF'); }
  if (o.hat === 'cowboy') { ellipse(a, x, hy - headR * 0.5, headR * 2.1, headR * 0.32, hc); fillPath(a, `M${x - headR * 0.9},${hy - headR * 0.5}Q${x - headR},${hy - headR * 1.9} ${x},${hy - headR * 1.45}Q${x + headR},${hy - headR * 1.9} ${x + headR * 0.9},${hy - headR * 0.5}Z`, hc); }
  // held items
  const item = (it, [ix, iy]) => {
    if (!it) return;
    if (it === 'bag') { rrect(a, ix - 8 * k, iy + 2 * k, 16 * k, 18 * k, 1.5 * k, o.bagCol ?? '#E8C574'); strokePath(a, `M${ix - 4 * k},${iy + 3 * k}Q${ix},${iy - 5 * k} ${ix + 4 * k},${iy + 3 * k}`, '#5A3A20', 1.2 * k); rect(a, ix - 8 * k, iy + 8 * k, 16 * k, 3 * k, CRIM[0]); }
    if (it === 'bread') { fillPath(a, `M${ix - 3 * k},${iy + 2 * k}L${ix + 3 * k},${iy - 26 * k}Q${ix + 7 * k},${iy - 28 * k} ${ix + 8 * k},${iy - 23 * k}L${ix + 3 * k},${iy + 4 * k}Z`, '#D79A4E'); for (let i = 0; i < 4; i++) strokePath(a, `M${ix + (1 + i * 1.6) * k},${iy - (6 + i * 5) * k}l${3 * k},${-2 * k}`, '#F3D49A', 1 * k); }
    if (it === 'cup') { rrect(a, ix - 4 * k, iy - 9 * k, 8 * k, 11 * k, 1.5 * k, '#F3E9D2'); rect(a, ix - 4 * k, iy - 6 * k, 8 * k, 3 * k, CRIM[0]); strokePath(a, `M${ix},${iy - 12 * k}c-3,-4 3,-6 0,-10`, 'rgba(246,240,230,.8)', 1 * k); }
    if (it === 'pizza') fillPath(a, `M${ix - 2 * k},${iy}L${ix + 16 * k},${iy - 8 * k}L${ix + 14 * k},${iy + 6 * k}Z`, '#E8B84A'), [[8, -2], [11, 2]].forEach(([dx, dy]) => ellipse(a, ix + dx * k, iy + dy * k, 1.8 * k, 1.8 * k, '#B3202E'));
    if (it === 'hanger') { strokePath(a, `M${ix},${iy}l0,-4M${ix - 10 * k},${iy + 4 * k}L${ix},${iy}L${ix + 10 * k},${iy + 4 * k}`, '#8E93A3', 1.2 * k); fillPath(a, `M${ix - 10 * k},${iy + 4 * k}h${20 * k}l${3 * k},${26 * k}h${-26 * k}Z`, o.hangerCol ?? '#3F6FA8'); }
    if (it === 'necklace') { strokePath(a, `M${ix - 7 * k},${iy - 2 * k}Q${ix},${iy + 10 * k} ${ix + 7 * k},${iy - 2 * k}`, GOLD, 1.2 * k); ellipse(a, ix, iy + 6 * k, 2.4 * k, 2.4 * k, '#5AC8F0'); p.light(ix, iy + 6 * k, 1.2 * k, '#BFF0FF', { strength: 0.7 }); }
    if (it === 'concha') { ellipse(a, ix, iy - 3 * k, 8 * k, 5 * k, '#F4A6B8'); strokePath(a, `M${ix - 6 * k},${iy - 3 * k}h${12 * k}M${ix},${iy - 7 * k}v${8 * k}`, '#E07A92', 0.8 * k); }
    if (it === 'ring') { strokePath(a, `M${ix + 6 * k},${iy - 14 * k}a${6 * k},${3 * k} 0 1,0 0.1,0`, o.ringCol ?? '#E84A6A', 2 * k); }
    if (it === 'beanbag') rrect(a, ix - 4 * k, iy - 9 * k, 9 * k, 8 * k, 2 * k, o.bagCol ?? '#C8202E');
    if (it === 'carrot') fillPath(a, `M${ix},${iy - 2 * k}l${12 * k},${-3 * k}l${-12 * k},${-3 * k}Z`, '#E8742A');
    if (it === 'songbook') { fillPath(a, `M${ix - 9 * k},${iy - 6 * k}l${9 * k},${-3 * k}l${9 * k},${3 * k}v${12 * k}l${-9 * k},${-3 * k}l${-9 * k},${3 * k}Z`, '#B3202E'); strokePath(a, `M${ix},${iy - 9 * k}v${12 * k}`, GOLD, 0.8 * k); }
    if (it === 'candle') { rect(a, ix - 2 * k, iy - 12 * k, 4 * k, 12 * k, '#F4EEDF'); p.light(ix, iy - 15 * k, 2 * k, '#FFD27A', { shape: `M${ix},${iy - 20 * k}q${3 * k},${4 * k} 0,${6 * k}q${-3 * k},${-2 * k} 0,${-6 * k}Z` }); }
    if (it === 'balloon') { strokePath(a, `M${ix},${iy}Q${ix + 6 * k},${iy - 30 * k} ${ix + 2 * k},${iy - 48 * k}`, '#E9DCC0', 0.8); ellipse(a, ix + 2 * k, iy - 58 * k, 9 * k, 11 * k, o.balloonCol ?? '#D8303C'); ellipse(a, ix - 1 * k, iy - 62 * k, 2.5 * k, 3.5 * k, 'rgba(255,255,255,.45)'); }
  };
  item(o.itemL, hL); item(o.itemR, hR);
}

/* ---------------- shared: a pop-up market tent ---------------- */
function tent(p, x0, w, top, base, canopy, stripe, sign, signCol = '#6A1520') {
  const a = p.a, cx = x0 + w / 2, eave = top + 34;
  // back wall glow + table
  rect(a, x0 + 6, eave + 14, w - 12, base - eave - 14, '#3A2420');
  p.glowShape(new Path2D(`M${x0 + 10},${eave + 16}h${w - 20}v${(base - eave) * 0.5}h${-(w - 20)}z`), '#2C1306', 1);
  for (const x of [x0 + 4, x0 + w - 4]) thin(p, (c) => rect(c, x - 1.6, eave, 3.2, base - eave, '#8E93A3'));
  // peaked canopy + scalloped valance
  fillPath(a, `M${x0 - 6},${eave}L${cx},${top}L${x0 + w + 6},${eave}Z`, canopy);
  if (stripe) { a.save(); a.clip(new Path2D(`M${x0 - 6},${eave}L${cx},${top}L${x0 + w + 6},${eave}Z`)); for (let i = -6; i < 7; i += 2) fillPath(a, `M${cx},${top}L${cx + i * (w / 12)},${eave}L${cx + (i + 1) * (w / 12)},${eave}Z`, stripe); a.restore(); }
  fillPath(a, `M${x0 - 8},${eave - 2}L${cx},${top - 3}L${x0 + w + 8},${eave - 2}L${x0 + w + 4},${eave + 1}Q${cx},${top + 6} ${x0 - 4},${eave + 1}Z`, SNOW);
  const val = new Path2D(); val.moveTo(x0 - 6, eave); val.lineTo(x0 + w + 6, eave); val.lineTo(x0 + w + 6, eave + 12);
  for (let x = x0 + w + 6; x > x0 - 6 + 0.1; x -= (w + 12) / 10) val.arc(x - (w + 12) / 20, eave + 12, (w + 12) / 20, 0, Math.PI, false);
  val.closePath(); fillPath(a, val, stripe ?? canopy);
  rect(a, x0 - 6, eave, w + 12, 3, 'rgba(255,255,255,.5)');
  for (let x = x0; x <= x0 + w; x += (w) / 9) p.light(x, eave + 20, 1.9, '#FFE0A0');
  // sign
  a.font = `700 12px ${FC}`; const tw = a.measureText(sign).width + 18;
  rrect(a, cx - tw / 2, top + 10, tw, 19, 3, '#F6ECD6'); strokePath(a, `M${cx - tw / 2 + 3},${top + 13}h${tw - 6}v13h${-(tw - 6)}z`, 'rgba(106,21,32,.4)', 0.6);
  a.textAlign = 'center'; a.fillStyle = signCol; a.fillText(sign, cx, top + 24);
  // table with cloth
  const ty = base - 34;
  rect(a, x0 + 2, ty, w - 4, 34, '#7A4A2A'); rect(a, x0 - 2, ty - 4, w + 4, 8, '#8E5A34');
  return { ty, eave, cx };
}

/* ======================================================================
   SPREAD 2 — THE CHRISTMAS MARKET (close-up)
   ====================================================================== */
export function mBackdrop() {
  const W = 780, H = 360, p = new Piece('m_backdrop', W, H, 201), a = p.a;
  nightArch(p, W, H, 203, (a2, r) => {
    // far row of vendor tents (white & red canopies from the plan), glowing
    for (let i = 0; i < 9; i++) {
      const x0 = 20 + i * 84, w = 74, top = 236 + (i % 2) * 6, eave = top + 22, col = i % 2 ? '#B3202E' : '#E9E6E0';
      fillPath(a2, `M${x0},${eave}L${x0 + w / 2},${top}L${x0 + w},${eave}Z`, col);
      fillPath(a2, `M${x0},${eave - 1}L${x0 + w / 2},${top - 2}L${x0 + w},${eave - 1}L${x0 + w - 3},${eave}Q${x0 + w / 2},${top + 4} ${x0 + 3},${eave}Z`, SNOW);
      rect(a2, x0, eave, w, 8, col);
      rect(a2, x0 + 4, eave + 8, w - 8, 60, '#3A2420');
      p.glowShape(new Path2D(`M${x0 + 6},${eave + 10}h${w - 12}v40h${-(w - 12)}z`), '#5A2A08', 0.9);
      for (let k = 0; k < 6; k++) p.light(x0 + 6 + k * 12.4, eave + 10, 1.4, '#FFE3A0');
    }
    canopyLine(p, 8, W - 8, 150, 60, 22, ['#FFE3A0', '#FFD27A', '#FFF0C8']);
    canopyLine(p, 8, W - 8, 196, 40, 22, ['#FF4D4D', '#45D27F', '#FFB43C', '#5C9DFF', '#FFE3A0']);
  });
  snowbank(a, W, H, 330, 6, 211, [SNOW_SH, '#9FB0D6']);
  return p;
}

export function mStalls() {
  const W = 820, H = 230, p = new Piece('m_stalls', W, H, 221), a = p.a;
  // ---- JEWELRY (left) ----
  const j = tent(p, 14, 270, 6, 214, '#F1EEE8', '#B3202E', 'Jewelry');
  // black velvet display with busts, rings and sparkling necklaces
  rect(a, 18, j.ty - 4, 262, 8, '#1A1420');
  for (const [x, col] of [[64, '#5AC8F0'], [116, '#E84A6A'], [168, '#7AE0A0'], [222, '#FFD86A']]) {
    fillPath(a, `M${x - 14},${j.ty - 4}L${x - 10},${j.ty - 40}Q${x},${j.ty - 54} ${x + 10},${j.ty - 40}L${x + 14},${j.ty - 4}Z`, '#221A2A');
    ellipse(a, x, j.ty - 52, 7, 8, '#221A2A');
    strokePath(a, `M${x - 9},${j.ty - 40}Q${x},${j.ty - 22} ${x + 9},${j.ty - 40}`, GOLD, 1.4);
    ellipse(a, x, j.ty - 28, 3.4, 3.4, col); p.light(x, j.ty - 28, 2.2, col, { core: '#FFFFFF', strength: 0.9 });
    for (let k = 0; k < 4; k++) { const t = (k + 0.5) / 4, px = lerp(x - 8, x + 8, t), py = j.ty - 40 + Math.sin(Math.PI * t) * 15; ellipse(a, px, py, 1.1, 1.1, '#FFF3C4'); }
  }
  // ring tray + a small oval mirror
  rrect(a, 236, j.ty - 14, 34, 10, 2, '#2A1E30'); for (let k = 0; k < 5; k++) { strokePath(a, `M${242 + k * 6},${j.ty - 9}a2.2,2.2 0 1,0 0.1,0`, k % 2 ? '#C9C9D4' : GOLD, 1.2); }
  ellipse(a, 30, j.ty - 36, 11, 16, '#B9846A'); ellipse(a, 30, j.ty - 36, 8.5, 13, '#BFD4EA'); ellipse(a, 27, j.ty - 41, 2.5, 4, 'rgba(255,255,255,.7)');
  // tablecloth: black velvet with gold fringe
  rect(a, 18, j.ty + 4, 262, 26, '#2A1A2E'); for (let x = 20; x < 278; x += 4) strokePath(a, `M${x},${j.ty + 30}v4`, GOLD, 1);
  // ---- BAKERY (right) ----
  const b = tent(p, 536, 270, 6, 214, '#F1EEE8', '#1F6B45', 'Bakery');
  // baskets of bread, baguettes, conchas
  const loaf = (x, y, w2, h2) => { ellipse(a, x, y, w2, h2, '#C9853E'); ellipse(a, x, y - h2 * 0.25, w2 * 0.85, h2 * 0.65, '#D99A50'); for (let k = -1; k <= 1; k++) strokePath(a, `M${x + k * w2 * 0.4 - 3},${y - h2 * 0.5}l6,${h2 * 0.5}`, '#F3D49A', 1.3); };
  rrect(a, 556, b.ty - 26, 70, 22, 4, '#9C6B3A'); for (let k = 0; k < 3; k++) strokePath(a, `M556,${b.ty - 20 + k * 6}h70`, '#6B4423', 0.8);
  loaf(574, b.ty - 30, 14, 8); loaf(604, b.ty - 31, 15, 9); loaf(589, b.ty - 38, 13, 8);
  rrect(a, 646, b.ty - 52, 26, 48, 4, '#9C6B3A');
  for (let k = 0; k < 5; k++) fillPath(a, `M${650 + k * 4},${b.ty - 18}L${646 + k * 5},${b.ty - 68 + (k % 2) * 6}q3,-3 6,1L${655 + k * 4},${b.ty - 18}Z`, k % 2 ? '#D79A4E' : '#C98A40');
  const concha = (x, y, col) => { ellipse(a, x, y, 10, 6.5, '#E7B46E'); ellipse(a, x, y - 2.5, 9, 5, col); strokePath(a, `M${x - 7},${y - 2.5}h14M${x - 4},${y - 6}l8,7M${x + 4},${y - 6}l-8,7`, 'rgba(255,255,255,.55)', 0.8); };
  rrect(a, 690, b.ty - 12, 96, 10, 3, '#EFE6D4');
  [[702, '#F4A6B8'], [724, '#F6E3B4'], [746, '#C98A5A'], [768, '#F4A6B8'], [713, '#F6E3B4'], [757, '#F4A6B8']].forEach(([x, col], i) => concha(x, b.ty - 18 - (i > 3 ? 9 : 0), col));
  rect(a, 540, b.ty + 4, 262, 26, '#F1EBDE'); for (let x = 540; x < 802; x += 16) rect(a, x, b.ty + 4, 8, 26, 'rgba(31,107,69,.85)');
  // shoppers at each stall
  figure(p, 126, 214, 62, { coat: '#2F6FC9', hat: 'pom', hatCol: '#F2C14E', skin: SKIN[1], armR: 'hold', itemR: 'necklace' });
  figure(p, 680, 214, 70, { coat: '#E8B84A', hat: 'beanie', hatCol: '#C8202E', skin: SKIN[3], armL: 'out', itemL: 'concha', scarf: '#1F6B45' });
  snowbank(a, W, H, 214, 3, 223);
  return p;
}

export function mThrift() {
  const W = 340, H = 205, p = new Piece('m_thrift', W, H, 231), a = p.a;
  const t = tent(p, 20, 300, 4, 190, '#2F4F8F', '#E9E6E0', 'Thrift & Vintage', '#24385F');
  // clothing rack with cool thrifted clothes
  const rackY = t.eave + 26;
  thin(p, (c) => { strokePath(c, `M44,${rackY}H296`, '#8E93A3', 2); rect(c, 42, rackY, 3, 190 - rackY, '#8E93A3'); rect(c, 294, rackY, 3, 190 - rackY, '#8E93A3'); });
  const clothes = [['#3F6FA8', 'denim'], ['#B3202E', 'flannel'], ['#E8B84A', 'jacket'], ['#2A2A30', 'leather'], ['#1F6B45', 'sweater'], ['#C86A2A', 'corduroy'], ['#7A4AA0', 'jacket'], ['#E9E6E0', 'sweater']];
  clothes.forEach(([col, kind], i) => {
    const x = 60 + i * 30;
    strokePath(a, `M${x},${rackY}l0,4M${x - 10},${rackY + 9}L${x},${rackY + 4}L${x + 10},${rackY + 9}`, '#8E93A3', 1.1);
    fillPath(a, `M${x - 11},${rackY + 9}h22l4,${46}h-30Z`, col);
    fillPath(a, `M${x - 11},${rackY + 9}l-5,30l5,1Z M${x + 11},${rackY + 9}l5,30l-5,1Z`, col);
    if (kind === 'flannel') for (let k = 0; k < 4; k++) { strokePath(a, `M${x - 13},${rackY + 16 + k * 10}h26`, '#2A1A1A', 1); strokePath(a, `M${x - 8 + k * 6},${rackY + 10}v44`, '#2A1A1A', 0.8); }
    if (kind === 'denim') { strokePath(a, `M${x},${rackY + 10}v44M${x - 8},${rackY + 24}h6M${x + 2},${rackY + 24}h6`, '#C9D4E8', 0.9); }
    if (kind === 'sweater') for (let k = 0; k < 3; k++) strokePath(a, `M${x - 12},${rackY + 30 + k * 5}h24`, k % 2 ? '#F2C14E' : '#C8202E', 1.4);
    if (kind === 'leather') strokePath(a, `M${x - 4},${rackY + 10}l4,10l4,-10`, '#5A5A66', 1);
  });
  // hats and sunglasses on top shelf, a boot pair, vinyl crate
  [[70, '#C86A2A'], [104, '#2A2A30'], [250, '#B3202E']].forEach(([x, col]) => { ellipse(a, x, t.ty - 2, 13, 3.5, col); fillPath(a, `M${x - 8},${t.ty - 2}Q${x},${t.ty - 18} ${x + 8},${t.ty - 2}Z`, col); });
  rrect(a, 150, t.ty - 18, 40, 18, 2, '#9C6B3A'); for (let k = 0; k < 5; k++) rect(a, 153 + k * 7, t.ty - 24, 5, 10, ['#2A2A30', '#B3202E', '#E8B84A', '#2F6FC9', '#2A2A30'][k]);
  rrect(a, 206, t.ty - 6, 22, 4, 2, '#1A1A1A'); ellipse(a, 211, t.ty - 6, 4, 3, '#1A1A1A'); ellipse(a, 223, t.ty - 6, 4, 3, '#1A1A1A');
  // a teen trying on a jacket
  figure(p, 170, 190, 66, { coat: '#3F6FA8', hat: 'beanie', hatCol: '#2A2A30', skin: SKIN[2], armL: 'out', itemL: 'hanger', hangerCol: '#B3202E', longHair: true, hair: HAIR[1] });
  snowbank(a, W, H, 190, 2.5, 233);
  return p;
}

export function mShoppers() {
  const W = 800, H = 150, p = new Piece('m_shoppers', W, H, 241), a = p.a, B = 142;
  figure(p, 40, B, 128, { coat: '#B3202E', hat: 'beanie', hatCol: '#E9E6E0', skin: SKIN[0], hair: HAIR[3], armR: 'down', itemR: 'bag', bagCol: '#E8C574', scarf: '#E9E6E0', longHair: true });
  figure(p, 92, B, 76, { coat: '#45A35F', hat: 'pom', hatCol: '#C8202E', skin: SKIN[0], armL: 'up', itemL: 'balloon', balloonCol: '#F2C14E' });
  figure(p, 148, B, 134, { coat: '#2A3A5F', hat: 'cowboy', hatCol: '#C9A06A', skin: SKIN[2], armR: 'hold', itemR: 'bread', scarf: '#B3202E' });
  figure(p, 206, B, 124, { coat: '#E8B84A', skin: SKIN[3], hair: HAIR[0], armL: 'down', itemL: 'bag', bagCol: '#B3202E', armR: 'hold', itemR: 'cup', longHair: true });
  figure(p, 262, B, 70, { coat: '#7A4AA0', hat: 'santa', skin: SKIN[1], armR: 'hold', itemR: 'concha' });
  figure(p, 318, B, 130, { coat: '#1F6B45', hat: 'beanie', hatCol: '#B3202E', skin: SKIN[4], armL: 'down', itemL: 'bag', bagCol: '#F3E9D2', scarf: '#F2C14E' });
  figure(p, 372, B, 122, { coat: '#C86A2A', skin: SKIN[1], hair: HAIR[4], longHair: true, armR: 'hold', itemR: 'necklace', scarf: '#2F6FC9' });
  figure(p, 428, B, 132, { coat: '#3F6FA8', hat: 'beanie', hatCol: '#E8B84A', skin: SKIN[3], armL: 'down', itemL: 'bag', bagCol: '#B3202E', armR: 'down', itemR: 'bag', bagCol2: '#E8C574' });
  figure(p, 482, B, 72, { coat: '#E84A6A', hat: 'pom', hatCol: '#E9E6E0', skin: SKIN[2], armR: 'up', itemR: 'balloon', balloonCol: '#2F6FC9', longHair: true });
  figure(p, 536, B, 126, { coat: '#2A2A30', skin: SKIN[0], hair: HAIR[1], armL: 'hold', itemL: 'hanger', hangerCol: '#E8B84A', scarf: '#C8202E' });
  figure(p, 592, B, 118, { coat: '#B3202E', hat: 'santa', skin: SKIN[4], armR: 'hold', itemR: 'cup' });
  figure(p, 646, B, 132, { coat: '#45A35F', hat: 'beanie', hatCol: '#2A2A30', skin: SKIN[2], armL: 'down', itemL: 'bag', bagCol: '#E8C574', armR: 'hold', itemR: 'bread' });
  figure(p, 700, B, 68, { coat: '#F2C14E', hat: 'pom', hatCol: '#45A35F', skin: SKIN[0], armL: 'hold', itemL: 'concha' });
  figure(p, 752, B, 124, { coat: '#2F6FC9', skin: SKIN[3], hair: HAIR[0], longHair: true, armL: 'down', itemL: 'bag', bagCol: '#F3E9D2', scarf: '#E9E6E0' });
  snowbank(a, W, H, B + 1, 2, 243);
  return p;
}

/* ======================================================================
   SPREAD 3 — FOOD TRUCKS
   ====================================================================== */
function snowman(a, x, base, h) {
  // the inflatable snowman from the event photo: green body, white face, black top hat with a red band
  const k = h / 200;
  ellipse(a, x, base - 55 * k, 46 * k, 58 * k, '#2E8B4E'); ellipse(a, x - 14 * k, base - 70 * k, 14 * k, 30 * k, 'rgba(255,255,255,.12)');
  for (let i = 0; i < 3; i++) ellipse(a, x, base - (85 - i * 22) * k, 5 * k, 5 * k, '#F3E9D2');
  rrect(a, x - 40 * k, base - 122 * k, 80 * k, 14 * k, 7 * k, '#C8202E');
  ellipse(a, x, base - 146 * k, 30 * k, 30 * k, '#F4F1EA');
  ellipse(a, x - 10 * k, base - 152 * k, 3.2 * k, 3.2 * k, '#1A1A1A'); ellipse(a, x + 10 * k, base - 152 * k, 3.2 * k, 3.2 * k, '#1A1A1A');
  fillPath(a, `M${x},${base - 145 * k}l${18 * k},${4 * k}l${-18 * k},${3 * k}Z`, '#E8742A');
  strokePath(a, `M${x - 10 * k},${base - 136 * k}Q${x},${base - 130 * k} ${x + 10 * k},${base - 136 * k}`, '#1A1A1A', 2 * k);
  rect(a, x - 32 * k, base - 176 * k, 64 * k, 6 * k, '#1A1A1A'); rect(a, x - 20 * k, base - 210 * k, 40 * k, 36 * k, '#1A1A1A'); rect(a, x - 20 * k, base - 186 * k, 40 * k, 8 * k, '#C8202E');
  for (const s of [-1, 1]) fillPath(a, `M${x + s * 40 * k},${base - 70 * k}Q${x + s * 72 * k},${base - 96 * k} ${x + s * 66 * k},${base - 120 * k}l${-s * 8 * k},${4 * k}Q${x + s * 58 * k},${base - 92 * k} ${x + s * 36 * k},${base - 56 * k}Z`, '#2E8B4E');
}
export function tBackdrop() {
  const W = 780, H = 360, p = new Piece('t_backdrop', W, H, 301), a = p.a;
  nightArch(p, W, H, 303, (a2, r) => {
    // live-oak tree line and the parking lot's tall light poles
    a2.fillStyle = '#141C45'; a2.beginPath(); a2.moveTo(0, H); a2.lineTo(0, 262);
    for (let x = 0; x <= W + 30; x += 30) a2.quadraticCurveTo(x - 15, 232 - r() * 26, x, 258 - r() * 8);
    a2.lineTo(W, H); a2.closePath(); a2.fill();
    for (const x of [96, 300, 520, 700]) { rect(a2, x - 1.4, 150, 2.8, 140, '#1A2150'); rect(a2, x - 10, 146, 20, 5, '#1A2150'); p.light(x - 6, 152, 2.6, '#FFF0D0', { twinkle: false }); p.light(x + 6, 152, 2.6, '#FFF0D0', { twinkle: false }); }
    // a row of parked cars in silhouette with a few headlight glints
    for (let i = 0; i < 14; i++) { const x = 10 + i * 56 + r() * 8, w = 46 + r() * 8, y = 286; fillPath(a2, `M${x},${y + 22}V${y + 10}Q${x + 4},${y + 8} ${x + 10},${y + 7}L${x + 16},${y}H${x + w - 14}L${x + w - 6},${y + 7}Q${x + w},${y + 8} ${x + w},${y + 12}V${y + 22}Z`, ['#232C60', '#2A3468', '#1E2656'][i % 3]); if (r() < 0.3) p.light(x + w - 3, y + 14, 1.4, '#FFF0D0', { twinkle: false, strength: 0.6 }); }
    snowman(a2, 640, 318, 170);
    canopyLine(p, 8, W - 8, 150, 50, 24, ['#FFE3A0', '#FFD27A']);
  });
  snowbank(a, W, H, 318, 6, 311, [SNOW_SH, '#9FB0D6']);
  return p;
}

function truck(p, x0, w, base, body, trim, name, font, nameCol, facing) {
  const a = p.a, top = base - 180, bodyTop = top + 26, floor = base - 34;
  const cab = facing < 0 ? [x0, x0 + 60] : [x0 + w - 60, x0 + w];
  const box = facing < 0 ? [x0 + 56, x0 + w] : [x0, x0 + w - 56];
  // box body with rounded roof, roof vents
  rrect(a, box[0], bodyTop, box[1] - box[0], floor - bodyTop, 10, body);
  rect(a, box[0], floor - 24, box[1] - box[0], 24, trim);
  rrect(a, box[0] + 20, bodyTop - 10, 34, 12, 3, '#C9CED8'); rrect(a, box[1] - 70, bodyTop - 8, 26, 10, 3, '#C9CED8');
  // cab
  const cx0 = cab[0], cx1 = cab[1];
  fillPath(a, facing < 0 ? `M${cx1},${bodyTop + 40}V${floor}H${cx0}V${bodyTop + 80}Q${cx0 + 4},${bodyTop + 44} ${cx0 + 26},${bodyTop + 40}Z` : `M${cx0},${bodyTop + 40}V${floor}H${cx1}V${bodyTop + 80}Q${cx1 - 4},${bodyTop + 44} ${cx1 - 26},${bodyTop + 40}Z`, body);
  const wx = facing < 0 ? cx0 + 8 : cx1 - 44;
  fillPath(a, `M${wx},${bodyTop + 52}h36v26h-36Z`, '#2A3450'); fillPath(a, `M${wx + 4},${bodyTop + 55}h12v20h-12Z`, 'rgba(255,255,255,.15)');
  ellipse(a, facing < 0 ? cx0 + 4 : cx1 - 4, floor - 14, 5, 4, '#FFF0C0'); p.light(facing < 0 ? cx0 + 4 : cx1 - 4, floor - 14, 3, '#FFF0C0', { twinkle: false });
  // serving window with lit interior, awning and menu board
  const sx0 = box[0] + 26, sx1 = box[1] - 26, sy0 = bodyTop + 52, sy1 = floor - 30;
  rect(a, sx0 - 3, sy0 - 3, sx1 - sx0 + 6, sy1 - sy0 + 6, '#E9E6E0');
  const win = `M${sx0},${sy0}h${sx1 - sx0}v${sy1 - sy0}h${-(sx1 - sx0)}Z`;
  fillPath(a, win, linGrad(a, 0, sy0, 0, sy1, [[0, '#FFE6B0'], [1, '#FFC875']])); p.glowShape(new Path2D(win), '#FFCF7A', 0.26);
  // a cook in the window
  ellipse(a, (sx0 + sx1) / 2 - 20, sy0 + 26, 9, 10, SKIN[2]); rrect(a, (sx0 + sx1) / 2 - 33, sy0 + 36, 26, 30, 6, '#F4F1EA'); rrect(a, (sx0 + sx1) / 2 - 29, sy0 + 10, 18, 9, 3, '#F4F1EA');
  strokePath(a, `M${(sx0 + sx1) / 2 - 24},${sy0 + 29}Q${(sx0 + sx1) / 2 - 20},${sy0 + 33} ${(sx0 + sx1) / 2 - 16},${sy0 + 29}`, '#6E2A1A', 1.1);
  rect(a, sx0 - 6, sy1, sx1 - sx0 + 12, 6, '#C9CED8');
  const aw = new Path2D(); aw.moveTo(sx0 - 12, sy0 - 4); aw.lineTo(sx1 + 12, sy0 - 4); aw.lineTo(sx1 + 18, sy0 + 12);
  for (let x = sx1 + 18; x > sx0 - 18 + 0.1; x -= (sx1 - sx0 + 36) / 8) aw.arc(x - (sx1 - sx0 + 36) / 16, sy0 + 12, (sx1 - sx0 + 36) / 16, 0, Math.PI, false);
  aw.closePath(); fillPath(a, aw, trim);
  a.save(); a.clip(aw); for (let x = sx0 - 18; x < sx1 + 18; x += (sx1 - sx0 + 36) / 4) rect(a, x, sy0 - 6, (sx1 - sx0 + 36) / 8, 30, '#F6EFE2'); a.restore();
  for (let x = sx0 - 12; x <= sx1 + 12; x += 12) p.light(x, sy0 + 22, 1.8, '#FFE0A0');
  // name on the side panel
  a.textAlign = 'center'; a.font = font; const nx = (box[0] + box[1]) / 2;
  a.lineWidth = 3; a.strokeStyle = 'rgba(0,0,0,.25)'; a.strokeText(name, nx, bodyTop + 38); a.fillStyle = nameCol; a.fillText(name, nx, bodyTop + 38);
  // wreath, wheels, snow on the roof
  for (let i = 0; i < 10; i++) { const an = i / 10 * Math.PI * 2; ellipse(a, (facing < 0 ? box[0] + 20 : box[1] - 20) + Math.cos(an) * 7, bodyTop + 22 + Math.sin(an) * 7, 3, 3, i % 2 ? PINE[0] : '#2B8758'); }
  for (const wx2 of [box[0] + 48, box[1] - 48, facing < 0 ? cx0 + 28 : cx1 - 28]) { ellipse(a, wx2, floor + 4, 17, 17, '#1A1A1E'); ellipse(a, wx2, floor + 4, 8, 8, '#B8BCC8'); ellipse(a, wx2, floor + 4, 3, 3, '#5A5E6A'); }
  fillPath(a, `M${box[0] + 6},${bodyTop + 2}Q${(box[0] + box[1]) / 2},${bodyTop - 8} ${box[1] - 6},${bodyTop + 2}L${box[1] - 6},${bodyTop + 5}L${box[0] + 6},${bodyTop + 5}Z`, SNOW);
  return { sx0, sx1, sy0, floor };
}
export function tTrucks() {
  const W = 840, H = 235, p = new Piece('t_trucks', W, H, 321), a = p.a, base = 222;
  const r1 = truck(p, 10, 300, base, '#C8202E', '#8E1B26', '550 Pizzeria', `700 22px ${FC}`, '#FFF3E0', -1);
  // pizza oven chimney with smoke
  rect(a, 230, base - 196, 12, 26, '#5A5E6A'); rect(a, 226, base - 198, 20, 5, '#3A3E4A');
  strokePath(a, 'M236,24c-8,-6 8,-10 0,-18', 'rgba(240,240,240,.7)', 2.4);
  const r2 = truck(p, 530, 300, base, '#F2C14E', '#C9962A', 'LaFe', `italic 600 34px ${FI}`, '#7A1E14', 1);
  // a menu chalkboard by each truck and people in line
  for (const [x, txt] of [[330, 'Pizza · Calzones'], [510, 'Tacos · Elote']]) { rrect(a, x - 22, base - 70, 44, 52, 3, '#2A2A30'); strokePath(a, `M${x - 18},${base - 18}l-4,16M${x + 18},${base - 18}l4,16`, '#6B4423', 2.4); a.font = `600 7px ${FC}`; a.fillStyle = '#F3E9D2'; a.textAlign = 'center'; txt.split(' · ').forEach((l, i) => a.fillText(l, x, base - 54 + i * 12)); }
  figure(p, 120, base, 84, { coat: '#2F6FC9', hat: 'beanie', hatCol: '#E8B84A', skin: SKIN[1], armR: 'up', itemR: 'pizza' });
  figure(p, 170, base, 96, { coat: '#1F6B45', skin: SKIN[3], hair: HAIR[0], longHair: true, scarf: '#B3202E', armL: 'hold', itemL: 'cup' });
  figure(p, 690, base, 92, { coat: '#B3202E', hat: 'cowboy', hatCol: '#C9A06A', skin: SKIN[2], armL: 'hold', itemL: 'cup' });
  figure(p, 640, base, 64, { coat: '#E84A6A', hat: 'pom', hatCol: '#E9E6E0', skin: SKIN[0], armL: 'up', itemL: 'balloon', balloonCol: '#F2C14E' });
  void r1; void r2;
  snowbank(a, W, H, base, 3, 323);
  return p;
}
export function tDiners() {
  const W = 800, H = 150, p = new Piece('t_diners', W, H, 341), a = p.a, B = 142;
  const table = (cx) => {
    ellipse(a, cx, B - 50, 52, 9, '#F4F1EA'); ellipse(a, cx, B - 52, 50, 7, '#FFFFFF');
    rect(a, cx - 3, B - 48, 6, 48, '#C9CED8'); ellipse(a, cx, B - 2, 16, 3, '#C9CED8');
    // pizza box, cups, a poinsettia
    fillPath(a, `M${cx - 30},${B - 58}l24,-4l10,6l-24,4Z`, '#E8D3A8'); fillPath(a, `M${cx - 24},${B - 58}l14,-2l6,4l-14,2Z`, '#E8B84A');
    for (const dx of [14, 26]) { rrect(a, cx + dx - 3, B - 66, 6, 10, 1.5, '#F3E9D2'); rect(a, cx + dx - 3, B - 63, 6, 3, CRIM[0]); }
    ellipse(a, cx + 2, B - 62, 6, 3.5, PINE[0]); [[0, -64], [-3, -63], [3, -63]].forEach(([dx, dy]) => ellipse(a, cx + 2 + dx, B + dy, 2.2, 2.2, '#C8202E'));
  };
  const chair = (x) => { rect(a, x - 9, B - 44, 18, 4, '#D9DCE4'); rect(a, x - 8, B - 40, 2.5, 40, '#C9CED8'); rect(a, x + 6, B - 40, 2.5, 40, '#C9CED8'); };
  const sitter = (x, sg, o) => { chair(x); figure(p, x, B - 34, 64, { ...o, w: 1.05 }); };
  for (const [cx, people] of [[130, [{ coat: '#B3202E', hat: 'santa', skin: SKIN[0], armR: 'hold', itemR: 'pizza' }, { coat: '#2F6FC9', skin: SKIN[3], hair: HAIR[0], longHair: true, armL: 'hold', itemL: 'cup' }]],
    [400, [{ coat: '#45A35F', hat: 'beanie', hatCol: '#C8202E', skin: SKIN[2], armR: 'hold', itemR: 'pizza' }, { coat: '#E8B84A', skin: SKIN[1], hair: HAIR[3], longHair: true, armL: 'hold', itemL: 'cup' }]],
    [670, [{ coat: '#7A4AA0', hat: 'pom', hatCol: '#E9E6E0', skin: SKIN[4], armR: 'hold', itemR: 'cup' }, { coat: '#2A3A5F', hat: 'cowboy', hatCol: '#C9A06A', skin: SKIN[2], armL: 'hold', itemL: 'pizza' }]]]) {
    sitter(cx - 66, 1, people[0]); sitter(cx + 66, -1, people[1]); table(cx);
  }
  figure(p, 266, B, 70, { coat: '#E84A6A', hat: 'pom', hatCol: '#F2C14E', skin: SKIN[0], armR: 'up', itemR: 'balloon', balloonCol: '#45A35F' });
  figure(p, 536, B, 124, { coat: '#1F6B45', skin: SKIN[3], hair: HAIR[1], scarf: '#E9E6E0', armL: 'hold', itemL: 'pizza', armR: 'hold', itemR: 'cup' });
  snowbank(a, W, H, B + 1, 2, 343);
  return p;
}

/* ---------------- page grounds for spreads 2 and 3 ---------------- */
export function groundMarket() {
  const W = 1000, H = 640, c = mk(W * PX, H * PX), x = c.getContext('2d'); x.scale(PX, PX); const r = rng(52);
  rect(x, 0, 0, W, H, '#F3E9D2');
  const g = new Path2D(); g.roundRect(14, 14, W - 28, H - 28, 4);
  x.fillStyle = linGrad(x, 0, 14, 0, H, [[0, '#7486BD'], [0.5, '#B6C4E4'], [1, '#EEF2FA']]); x.fill(g);
  x.save(); x.clip(g);
  // a red-paver plaza laid in a grid, dusted with snow
  for (let y = 300; y < H; y += 14) for (let xx = 14 + ((y / 14) % 2) * 14; xx < W; xx += 28) { const tone = 0.85 + r() * 0.25; x.fillStyle = `rgb(${150 * tone | 0},${88 * tone | 0},${78 * tone | 0})`; x.beginPath(); x.roundRect(xx + 1, y + 1, 26, 12, 2); x.fill(); }
  for (let i = 0; i < 260; i++) ellipse(x, r() * W, 300 + r() * 340, 8 + r() * 30, 3 + r() * 6, `rgba(240,244,252,${(0.5 + r() * 0.4).toFixed(2)})`);
  x.fillStyle = linGrad(x, 0, 270, 0, 330, [[0, 'rgba(182,196,228,1)'], [1, 'rgba(182,196,228,0)']]); x.fillRect(0, 270, W, 60);
  x.restore();
  x.beginPath(); x.roundRect(26, 26, W - 52, H - 52, 3); x.strokeStyle = 'rgba(201,163,90,.6)'; x.lineWidth = 1.5; x.stroke();
  gouache(c, 19, 0.7); return c;
}
export function groundTrucks() {
  const W = 1000, H = 640, c = mk(W * PX, H * PX), x = c.getContext('2d'); x.scale(PX, PX); const r = rng(53);
  rect(x, 0, 0, W, H, '#F3E9D2');
  const g = new Path2D(); g.roundRect(14, 14, W - 28, H - 28, 4);
  x.fillStyle = linGrad(x, 0, 14, 0, H, [[0, '#4A4E66'], [1, '#8A8EA6']]); x.fill(g);
  x.save(); x.clip(g);
  // the parking lot: painted bays, a red fire-lane stripe, snow drifting over the asphalt
  for (let xx = 60; xx < W; xx += 70) { x.strokeStyle = 'rgba(240,240,236,.75)'; x.lineWidth = 3; x.beginPath(); x.moveTo(xx, 380); x.lineTo(xx + 12, 520); x.stroke(); }
  x.strokeStyle = 'rgba(200,40,46,.8)'; x.lineWidth = 6; x.beginPath(); x.moveTo(14, 560); x.lineTo(W - 14, 560); x.stroke();
  for (let i = 0; i < 220; i++) ellipse(x, r() * W, 320 + r() * 320, 10 + r() * 40, 3 + r() * 7, `rgba(240,244,252,${(0.35 + r() * 0.5).toFixed(2)})`);
  x.fillStyle = linGrad(x, 0, 300, 0, 380, [[0, 'rgba(182,196,228,1)'], [1, 'rgba(182,196,228,0)']]); x.fillRect(0, 300, W, 80);
  x.restore();
  x.beginPath(); x.roundRect(26, 26, W - 52, H - 52, 3); x.strokeStyle = 'rgba(201,163,90,.6)'; x.lineWidth = 1.5; x.stroke();
  gouache(c, 23, 0.7); return c;
}

export { figure, tent, nightArch, canopyLine, SKIN, HAIR };

export const SPREAD_PIECES = [
  { id: 'm_backdrop', spread: 2, fn: mBackdrop, wR: 390, h: 360, y0: 360 },
  { id: 'm_stalls', spread: 2, fn: mStalls, wR: 410, h: 230, y0: 420 },
  { id: 'm_thrift', spread: 2, fn: mThrift, wR: 170, h: 205, y0: 462 },
  { id: 'm_shoppers', spread: 2, fn: mShoppers, wR: 400, h: 150, y0: 500 },
  { id: 't_backdrop', spread: 3, fn: tBackdrop, wR: 390, h: 360, y0: 360 },
  { id: 't_trucks', spread: 3, fn: tTrucks, wR: 420, h: 235, y0: 425 },
  { id: 't_diners', spread: 3, fn: tDiners, wR: 400, h: 150, y0: 495 },
];
void GOLD_HI; void GOLD_SH; void WARM; void NAVY; void radGrad; void starN; void FT;
