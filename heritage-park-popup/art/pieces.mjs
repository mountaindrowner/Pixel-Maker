// The seven pop-up pieces (spec §3.3 / §5.3), drawn in design units.
// Content follows the real site: The Crossroads sanctuary, the octagonal Heritage Park
// gazebo, black iron fence with café lights, wooden market huts, round café tables.
import {
  Piece, Path2D, rng, vn, fbm, cl, lerp, hex, star4, starN, linGrad, radGrad, fillPath, strokePath,
  ellipse, rect, rrect, curveText, FT, FC, FI, mk, PX,
} from './lib.mjs';

const STOCK = '#F3E9D2', GOLD = '#E8C574', GOLD_HI = '#FFF3C4', GOLD_SH = '#B98431';
const SNOW_SH = '#C4D1EA', SNOW = '#EEF2FA', WARM = '#FFD27A';
const CRIM = ['#B3202E', '#8E1B26', '#6E0F1B'], PINE = ['#1F6B45', '#17573A'];
const NAVY = '#0F1736';

const thin = (p, fn) => { fn(p.a); fn(p.th); };

/* soft wavy snowbank along the bottom: y0 = top line, full width, opaque to the base */
function snowbank(x, W, H, y0, amp, seed, cols = [SNOW, SNOW_SH]) {
  const r = rng(seed);
  let d = `M0,${H}L0,${y0}`;
  const n = Math.ceil(W / 40);
  for (let i = 0; i < n; i++) {
    const xa = (i + 0.5) * W / n, xb = (i + 1) * W / n, ya = y0 - amp * (0.3 + r()), yb = y0 + (r() - 0.5) * amp * 0.6;
    d += `Q${xa.toFixed(1)},${ya.toFixed(1)} ${xb.toFixed(1)},${yb.toFixed(1)}`;
  }
  d += `L${W},${H}Z`;
  fillPath(x, d, linGrad(x, 0, y0 - amp, 0, H, [[0, cols[0]], [0.55, cols[0]], [1, cols[1]]]));
  // blue shadow scallops for form (pigment, not light)
  x.save(); x.clip(new Path2D(d));
  for (let i = 0; i < n * 2; i++) { const cx = r() * W, cy = y0 + (H - y0) * (0.55 + r() * 0.5); ellipse(x, cx, cy, 18 + r() * 26, 4 + r() * 4, 'rgba(150,170,212,.35)'); }
  x.restore();
}
function snowCap(x, d, fill = SNOW) { fillPath(x, d, fill); }

/* ======================================================================
   0  NIGHT SKY  780 × 380
   ====================================================================== */
export function sky() {
  const W = 780, H = 380, p = new Piece('sky', W, H, 21), a = p.a, r = p.rnd;
  const arch = `M8,${H}L8,128C112,46 262,12 390,12C518,12 668,46 772,128L772,${H}Z`;
  const archP = new Path2D(arch);
  fillPath(a, archP, linGrad(a, 0, 12, 0, 310, [[0, '#060C24'], [0.42, '#14215A'], [0.72, '#2B3477'], [1, '#76506E']]));
  a.save(); a.clip(archP);
  // faint winter milky way: a diagonal band of mottled haze, painted in thin glazes
  for (let i = 0; i < 1400; i++) {
    const t = r(), off = (r() + r() + r() - 1.5) * 46, cx = lerp(60, 740, t) + off * 0.4, cy = lerp(70, 250, t) + off, rr = 3 + r() * 12;
    ellipse(a, cx, cy, rr, rr * 0.6, `rgba(${160 + r() * 60 | 0},${155 + r() * 50 | 0},${215 + r() * 40 | 0},${(0.006 + r() * 0.012).toFixed(3)})`, -0.45 + (r() - 0.5));
  }
  for (let i = 0; i < 260; i++) { const t = r(), off = (r() + r() - 1) * 40, x = lerp(60, 740, t) + off * 0.4, y = lerp(70, 250, t) + off; if (y > 30) ellipse(a, x, y, 0.35 + r() * 0.35, 0.35 + r() * 0.35, `rgba(235,240,255,${(0.35 + r() * 0.4).toFixed(2)})`); }
  // glow of the horizon (pigment, a dusky violet wash)
  ellipse(a, 390, 330, 420, 90, 'rgba(150,96,120,.18)');
  // stars
  const inArch = (x, y) => y > 12 + ((x - 390) / 380) ** 2 * 116 + 10;
  let n = 0;
  while (n < 96) {
    const x = 26 + r() * 728, y = 30 + r() * 230; if (!inArch(x, y)) continue; n++;
    const rr = 0.55 + r() ** 2 * 1.5, warm = r() < 0.25;
    const col = warm ? '#FFE9C2' : r() < 0.3 ? '#DDE6FF' : '#FFFFFF';
    if (r() < 0.45) p.light(x, y, rr, col, { twinkle: true, core: '#ffffff', strength: 0.55 + r() * 0.45 });
    else ellipse(a, x, y, rr, rr, col);
  }
  // five four-point twinkle stars
  [[150, 118, 7], [262, 84, 5], [586, 150, 6], [700, 196, 5], [96, 214, 4.5]].forEach(([x, y, s]) => {
    const d = star4(x, y, s * 2.1, s * 0.32);
    p.light(x, y, s * 0.5, '#FFF8E8', { shape: d, twinkle: true, strength: 0.9 });
  });
  // the moon, upper right (82%, 25%)
  const mx = 640, my = 95, mr = 27;
  ellipse(a, mx, my, mr, mr, '#FFF1CF');
  [[-8, -6, 7, 0.14], [9, 7, 5, 0.12], [-2, 12, 4, 0.1], [10, -10, 3.5, 0.1], [-13, 6, 3, 0.09]].forEach(([dx, dy, rr, o]) => ellipse(a, mx + dx, my + dy, rr, rr * 0.9, `rgba(176,150,110,${o})`));
  p.glowShape(new Path2D(`M${mx + mr},${my}A${mr},${mr} 0 1 1 ${mx - mr},${my}A${mr},${mr} 0 1 1 ${mx + mr},${my}Z`), '#E8DABA', 0.55);
  // star of Bethlehem directly above centre (x = W/2, y ≈ 15%)
  const bx = 390, by = 57;
  const beth = `M${bx},${by - 30}L${bx + 3.2},${by - 3.2}L${bx + 24},${by}L${bx + 3.2},${by + 3.2}L${bx},${by + 62}L${bx - 3.2},${by + 3.2}L${bx - 24},${by}L${bx - 3.2},${by - 3.2}Z`;
  const diag = starN(bx, by, 13, 2.2, 4, Math.PI / 4 - Math.PI / 2);
  fillPath(a, beth, '#FFF8E6'); fillPath(a, diag, '#FFF3D0');
  p.glowShape(new Path2D(beth), '#FFF4DA', 1); p.glowShape(new Path2D(diag), '#FFF4DA', 0.9);
  ellipse(p.e, bx, by, 5, 5, '#ffffff');
  // far horizon: live-oak treeline with town lights and two parking-lot light poles
  const canopy = (y0, amp, col, seed, step) => {
    const rr = rng(seed); a.fillStyle = col; a.beginPath(); a.moveTo(0, H); a.lineTo(0, y0);
    for (let x = 0; x <= W + step; x += step) { const yy = y0 - amp * (0.35 + rr() * 0.65); a.quadraticCurveTo(x - step / 2, yy - amp * 0.35, x, y0 - amp * 0.2 * rr()); }
    a.lineTo(W, H); a.closePath(); a.fill();
    for (let i = 0; i < W / 6; i++) { const ex = rr() * W, er = 5 + rr() * 9; ellipse(a, ex, y0 - amp * 0.25 - rr() * amp * 0.45 + er * 0.6, er, er * 0.8, col); }
  };
  canopy(296, 24, '#232C60', 5, 26);
  [[118, 250], [664, 258]].forEach(([x, top]) => { rect(a, x - 0.7, top, 1.4, 300 - top, '#1A2150'); rect(a, x - 5, top - 2, 10, 2.4, '#1A2150'); p.light(x - 3, top + 1.4, 1.5, '#FFE1A0', { twinkle: false, strength: 0.9 }); p.light(x + 3, top + 1.4, 1.5, '#FFE1A0', { twinkle: false, strength: 0.9 }); });
  for (let i = 0; i < 34; i++) { const x = 20 + r() * 740, y = 292 + r() * 14; p.light(x, y, 0.9 + r() * 0.5, r() < 0.8 ? '#FFC977' : '#FFE7B0', { twinkle: r() < 0.5, strength: 0.6 }); }
  canopy(318, 26, '#141C45', 9, 34);
  // Heritage Park's long brown-roofed hall, glimpsed either side of the church
  const hall = (x0, x1) => {
    const y0 = 318, roof = `M${x0 - 6},${y0}L${x0 + 14},${y0 - 22}L${x1 - 14},${y0 - 22}L${x1 + 6},${y0}Z`;
    fillPath(a, roof, '#3E2A2E'); strokePath(a, `M${x0 + 14},${y0 - 22}L${x1 - 14},${y0 - 22}`, '#DDE6F6', 2.4);
    fillPath(a, `M${x0 - 6},${y0}L${x0 + 14},${y0 - 22}L${x0 + 18},${y0 - 21}L${x0 + 2},${y0}Z`, 'rgba(230,238,250,.8)');
    rect(a, x0, y0, x1 - x0, 26, '#5B4E5E'); rect(a, x0, y0, x1 - x0, 3, '#2A2232');
    for (let x = x0 + 14; x < x1 - 14; x += 34) {
      rect(a, x, y0 + 8, 12, 12, '#2A1E22');
      p.light(x + 6, y0 + 14, 5.2, WARM, { shape: `M${x + 1},${y0 + 9}h10v10h-10Z`, twinkle: false, strength: 0.75, core: '#FFE9B8' });
      rect(a, x + 5.6, y0 + 9, 0.8, 10, '#6B4426');
    }
    for (let x = x0 + 31; x < x1 - 14; x += 68) { ellipse(a, x, y0 + 6, 4.2, 4.2, PINE[0]); ellipse(a, x, y0 + 6, 2, 2, '#5B4E5E'); fillPath(a, `M${x - 2},${y0 + 9}l2,-1.5l2,1.5l-1,3h-2z`, CRIM[0]); }
  };
  hall(96, 300); hall(480, 690);
  // snowy strip along the bottom (base strip, fully opaque)
  snowbank(a, W, H, 350, 8, 77, [SNOW_SH, '#9FB0D6']);
  a.restore();
  return p;
}

/* ======================================================================
   1  THE CROSSROADS  420 × 340   (front elevation, centred on the crease)
   ====================================================================== */
export function church() {
  // Front elevation of The Crossroads (photo): a wide low-pitched stucco gable with an open arched
  // bell-cote and cross on the peak, a rounded central bay with an arched entrance, a large arched
  // opening flanked by two small ones, small arched windows along the base, terracotta side wings
  // and two palms. Centred on the crease.
  const W = 420, H = 340, p = new Piece('church', W, H, 31), a = p.a, c = 210;
  const STUCCO = linGrad(a, 0, 60, 0, 340, [[0, '#EFEAE0'], [1, '#E2DBCD']]), STUCCO_SH = '#D3CBBB', TERRA = '#B4553A', TERRA_D = '#83351F';
  const archD = (x, y, w, h) => `M${x},${y + h}L${x},${y + w / 2}A${w / 2},${w / 2} 0 0 1 ${x + w},${y + w / 2}L${x + w},${y + h}Z`;
  const litArch = (x, y, w, h, strength = 0.45, frame = true) => {
    if (frame) fillPath(a, archD(x - 1.6, y - 1.6, w + 3.2, h + 1.6), STUCCO_SH);
    fillPath(a, archD(x, y, w, h), '#3B2A22');
    const inner = archD(x + 1.3, y + 1.3, w - 2.6, h - 1.3);
    fillPath(a, inner, linGrad(a, 0, y, 0, y + h, [[0, '#FFE3A1'], [1, '#FFC765']]));
    p.glowShape(new Path2D(inner), '#FFCF7A', strength);
  };
  // ---- terracotta side wings ----
  for (const s of [-1, 1]) {
    const x0 = s < 0 ? 6 : 372, x1 = s < 0 ? 48 : 414;
    rect(a, x0, 236, x1 - x0, 104, STUCCO);
    const roof = s < 0 ? `M${x0 - 4},238L${x0 + 6},222L${x1},222L${x1},238Z` : `M${x0},238L${x0},222L${x1 - 6},222L${x1 + 4},238Z`;
    fillPath(a, roof, TERRA);
    for (let x = x0; x < x1; x += 4.2) strokePath(a, `M${x},223V238`, TERRA_D, 0.8, 'butt');
    rect(a, x0 - 4, 237, x1 - x0 + 8, 2.4, TERRA_D);
    fillPath(a, `M${x0 + (s < 0 ? 6 : 0)},222q${(x1 - x0) / 2},-4 ${x1 - x0 - (s < 0 ? 6 : 6)},0z`, SNOW);
    litArch(x0 + 14, 296, 14, 26, 0.4);
  }
  // ---- main gable (low pitch, smooth parapet edge) ----
  const gable = `M36,156L${c},74L384,156L384,340L36,340Z`;
  fillPath(a, gable, STUCCO);
  fillPath(a, `M${c},74L384,156L384,340L${c},340Z`, 'rgba(120,110,140,.05)');
  strokePath(a, `M36,156L${c},74L384,156`, '#D9D1C1', 3.4);                 // parapet cap
  fillPath(a, `M30,156L${c},70L390,156L384,158Q300,124 ${c},80Q120,124 36,158Z`, SNOW);
  // warm café lights along the roof line
  for (let t = 0.03; t < 0.985; t += 0.034) {
    const x = lerp(40, 380, t), y = 78 + Math.abs(x - c) / (c - 40) * 78 + 4 + Math.sin(t * Math.PI * 12) * 1.2;
    p.light(x, y + 3, 1.7, ['#FFE2A0', '#FFD27A', '#FFF0C8'][Math.round(t * 30) % 3]);
  }
  // ---- open arched bell-cote with the cross (opening is cut through the card) ----
  const bx0 = c - 30, bx1 = c + 30, bTop = 0, bBot = 80, th = 6.5;
  const outer = archD(bx0, bTop, bx1 - bx0, bBot - bTop);
  const innerW = bx1 - bx0 - 2 * th, inner = archD(bx0 + th, bTop + th, innerW, bBot - bTop - th - 4);
  a.save(); const bc = new Path2D(outer); bc.addPath(new Path2D(inner)); a.fillStyle = STUCCO; a.fill(bc, 'evenodd');
  a.restore();
  strokePath(a, `M${bx0 + th + 1},${bBot - 4}V${bTop + th + innerW / 2}A${innerW / 2 - 1},${innerW / 2 - 1} 0 0 1 ${bx1 - th - 1},${bTop + th + innerW / 2}V${bBot - 4}`, STUCCO_SH, 1.2);
  rect(a, bx0 - 3, bBot - 5, bx1 - bx0 + 6, 6, '#E4DDCF');
  // cross inside the opening, standing on the sill
  fillPath(a, `M${c - 3.2},18h6.4v58h-6.4Z M${c - 15},31h30v6.4h-30Z`, '#EDE7DC');
  strokePath(a, `M${c + 3.2},18v58M${c - 15},37.4h30`, STUCCO_SH, 0.9, 'butt');
  fillPath(a, `M${bx0 - 1},${bTop + 30}A${(bx1 - bx0) / 2 + 1},${(bx1 - bx0) / 2 + 1} 0 0 1 ${bx1 + 1},${bTop + 30}L${bx1 - 2},${bTop + 30}A${(bx1 - bx0) / 2 - 2},${(bx1 - bx0) / 2 - 2} 0 0 0 ${bx0 + 2},${bTop + 30}Z`, SNOW);
  // ---- large arched opening flanked by two small arched windows ----
  litArch(c - 21, 150, 42, 40, 0.5);
  litArch(c - 44, 166, 12, 28, 0.4); litArch(c + 32, 166, 12, 28, 0.4);
  // ---- rounded central bay with the arched entrance ----
  const bay = `M${c - 36},340L${c - 36},226A36,36 0 0 1 ${c + 36},226L${c + 36},340Z`;
  fillPath(a, bay, linGrad(a, c - 36, 0, c + 36, 0, [[0, '#F4F0E8'], [0.55, '#EDE7DC'], [1, '#D9D1C2']]));
  strokePath(a, `M${c - 36},340L${c - 36},226A36,36 0 0 1 ${c + 36},226L${c + 36},340`, STUCCO_SH, 1.2);
  fillPath(a, `M${c - 37},226A37,37 0 0 1 ${c + 37},226L${c + 33},224A33,33 0 0 0 ${c - 33},224Z`, SNOW);
  // entrance: deep arched recess, warm glass doors, wreath
  fillPath(a, archD(c - 21, 270, 42, 70), STUCCO_SH);
  fillPath(a, archD(c - 17, 275, 34, 65), '#3B2A22');
  [[c - 15, c - 1], [c + 1, c + 15]].forEach(([x0, x1]) => { const d = `M${x0},339V300H${x1}V339Z`; fillPath(a, d, linGrad(a, 0, 300, 0, 339, [[0, '#FFE0A0'], [1, '#FFBE5C']])); p.glowShape(new Path2D(d), '#FFC870', 0.5); });
  const fan = archD(c - 15, 277, 30, 21); fillPath(a, fan, '#FFD891'); p.glowShape(new Path2D(fan), '#FFC870', 0.45);
  strokePath(a, `M${c},279V298M${c - 15},298H${c + 15}`, '#7A4A26', 1.2, 'butt');
  for (let i = 0; i < 12; i++) { const an = i / 12 * Math.PI * 2; ellipse(a, c + Math.cos(an) * 7, 256 + Math.sin(an) * 7, 3.2, 3.2, i % 2 ? PINE[0] : '#2B8758'); }
  fillPath(a, `M${c},263l-6,-3v7zM${c},263l6,-3v7z`, CRIM[0]);
  // small arched windows along the base of the main wall
  [58, 82, 106, 300, 324, 348].forEach((x) => litArch(x, 306, 12, 22, 0.35));
  // stone plinth + steps
  rect(a, 6, 334, 408, 6, '#C9C1B1'); rect(a, c - 30, 334, 60, 6, '#D9D3C6');
  // ---- two palms flanking the bay, trunks wrapped in warm lights ----
  const palm = (x, top, lean, seed) => {
    const r = rng(seed), bend = (t) => x + lean * t * t;
    for (let k = 0; k < 18; k++) {
      const t0 = k / 18, t1 = (k + 1) / 18, y0 = lerp(338, top, t0), y1 = lerp(338, top, t1), w = lerp(5.4, 3.6, t0);
      fillPath(a, `M${bend(t0) - w},${y0}L${bend(t1) - w * 0.95},${y1}L${bend(t1) + w * 0.95},${y1}L${bend(t0) + w},${y0}Z`, k % 2 ? '#6E5438' : '#5E4630');
      strokePath(a, `M${bend(t0) - w},${y0}L${bend(t0) + w},${y0 - 1.5}`, '#3E2C1C', 0.8, 'butt');
    }
    for (let k = 0; k < 15; k++) { const t = k / 15, y = lerp(334, top + 8, t), side = k % 2 ? 1 : -1; p.light(bend(t) + side * 3.2, y, 1.4, ['#FFE2A0', '#FF4D4D', '#45D27F', '#FFB43C'][k % 4]); }
    const cx = bend(1), cy = top;
    for (let k = 0; k < 13; k++) {
      const an = Math.PI + (k / 12) * Math.PI + (r() - 0.5) * 0.25, len = 30 + r() * 16, droop = 10 + r() * 12;
      const ex = cx + Math.cos(an) * len, ey = cy + Math.sin(an) * len * 0.55 + droop, mx = cx + Math.cos(an) * len * 0.5, my = cy + Math.sin(an) * len * 0.5 - 4;
      const nx = -(ey - cy) / len, ny = (ex - cx) / len;
      fillPath(a, `M${cx},${cy}Q${mx + nx * 5},${my + ny * 5} ${ex},${ey}Q${mx - nx * 5},${my - ny * 5} ${cx},${cy}Z`, k % 2 ? PINE[1] : '#2C7A4E');
      for (let q = 1; q < 9; q++) { const t = q / 9, px = (1 - t) ** 2 * cx + 2 * (1 - t) * t * mx + t * t * ex, py = (1 - t) ** 2 * cy + 2 * (1 - t) * t * my + t * t * ey; strokePath(a, `M${px},${py}l${nx * 6 + (ex - cx) * 0.06},${ny * 6 + 3}M${px},${py}l${-nx * 6 + (ex - cx) * 0.06},${-ny * 6 + 3}`, k % 2 ? '#174F35' : '#1F6B45', 1.3); }
    }
    ellipse(a, cx, cy + 2, 5, 4, '#4A3622');
  };
  palm(132, 180, -10, 71); palm(288, 186, 12, 73);
  // shrubs along the front with red poinsettias
  const rr = rng(311);
  for (const x0 of [10, 44, 120, 258, 336, 380]) {
    for (let k = 0; k < 5; k++) ellipse(a, x0 + 4 + rr() * 24, 330 + rr() * 5, 6 + rr() * 4, 5 + rr() * 3, k % 2 ? PINE[1] : '#1C5E3D');
    for (let k = 0; k < 3; k++) ellipse(a, x0 + 4 + rr() * 24, 325 + rr() * 3, 4 + rr() * 3, 1.6, SNOW);
    for (let k = 0; k < 3; k++) ellipse(a, x0 + 6 + rr() * 20, 331 + rr() * 4, 1.6, 1.6, '#D0283A');
  }
  snowbank(a, W, H, 335, 2.5, 13);
  return p;
}

/* ======================================================================
   2  TREE + GAZEBO  840 × 300  (joined by a 30 u snowbank; middle open)
   ====================================================================== */
function christmasTree(p, cx, top, base, hw) {
  const a = p.a, r = rng(41);
  // trunk
  rect(a, cx - 9, base - 20, 18, 26, '#4A2C1A'); rect(a, cx - 9, base - 20, 6, 26, '#5E3A22');
  // boughs: five tiers of drooping, needle-edged branches, back to front
  const tiers = 6, T = [];
  for (let i = 0; i < tiers; i++) {
    const f0 = i / tiers, f1 = (i + 1.35) / tiers;
    T.push([lerp(top + 14, base - 26, f0 ** 1.05), lerp(top + 14, base - 26, Math.min(1, f1) ** 1.05) + 6, hw * (0.3 + 0.7 * Math.min(1, f1))]);
  }
  T.forEach(([yt, yb, w], i) => {
    // tier silhouette with drooping branch tips
    let d = `M${cx},${yt}`; const n = 5 + i;
    d += `Q${cx + w * 0.45},${yt + (yb - yt) * 0.45} ${cx + w},${yb}`;
    for (let k = n; k >= 0; k--) { const t = k / n, x = cx + lerp(-w, w, t), y = yb - Math.sin(t * Math.PI) * 6 + (k % 2 ? 3 : 0); if (k < n) d += `Q${x + w / n},${y + 7} ${x},${y}`; }
    d += `Q${cx - w * 0.45},${yt + (yb - yt) * 0.45} ${cx},${yt}Z`;
    const tp = new Path2D(d);
    fillPath(a, tp, linGrad(a, cx - w, 0, cx + w, 0, [[0, '#2A7E52'], [0.5, '#1F6B45'], [1, '#164F35']]));
    a.save(); a.clip(tp);
    // needle clumps
    for (let k = 0; k < w * 2.4; k++) {
      const y = lerp(yt, yb + 4, Math.sqrt(r())), span = w * (y - yt) / (yb - yt), x = cx + (r() * 2 - 1) * span;
      const ang = Math.atan2(y - yt + 8, (x - cx) || 0.01) + (r() - 0.5) * 0.6, len = 4 + r() * 7;
      strokePath(a, `M${x},${y}l${Math.cos(ang) * len},${Math.sin(ang) * len * 0.6}`, r() < 0.5 ? '#2D8A5A' : r() < 0.5 ? '#124530' : '#1A5E3E', 1.1 + r());
    }
    // snow on the tips of each tier
    for (let k = 0; k <= n; k++) { const t = k / n, x = cx + lerp(-w, w, t) * 0.96, y = yb - Math.sin(t * Math.PI) * 6 - 2; ellipse(a, x, y, 6 + r() * 4, 2.2, 'rgba(238,242,250,.95)'); }
    a.restore();
  });
  // tinsel garland (gold beads) and warm bulb garland, spiralling
  for (let g = 0; g < 4; g++) {
    const y0 = lerp(top + 40, base - 50, g / 3.3), y1 = y0 + 26;
    const w0 = hw * lerp(0.35, 0.95, (y0 - top) / (base - top)), w1 = hw * lerp(0.35, 0.95, (y1 - top) / (base - top));
    const d = `M${cx - w0 * 0.9},${y0}Q${cx},${(y0 + y1) / 2 + 18} ${cx + w1 * 0.9},${y1}`;
    strokePath(a, d, GOLD_SH, 2.2); strokePath(a, d, GOLD, 1.2);
    for (let t = 0.04; t < 1; t += 0.085) {
      const qx = (1 - t) ** 2 * (cx - w0 * 0.9) + 2 * (1 - t) * t * cx + t * t * (cx + w1 * 0.9), qy = (1 - t) ** 2 * y0 + 2 * (1 - t) * t * ((y0 + y1) / 2 + 18) + t * t * y1;
      p.light(qx, qy + 3, 2.1, ['#FFE4A0', '#FFD27A', '#FFF0C8'][Math.floor(t * 30) % 3]);
    }
  }
  // ornaments
  const orn = ['#C8202E', '#E8B84A', '#2F6FC9', '#DDE3EE', '#B3202E'];
  T.forEach(([yt, yb, w], i) => {
    for (let k = 0; k < 3 + i * 2; k++) {
      const y = lerp(yt, yb, 0.4 + r() * 0.55), span = w * (y - yt) / (yb - yt) * 0.85, x = cx + (r() * 2 - 1) * span, rr = 3.2 + r() * 2.4, col = orn[(k + i) % orn.length];
      strokePath(a, `M${x},${y - rr - 2}V${y - rr}`, '#B98431', 0.8);
      ellipse(a, x, y, rr, rr, col);
      ellipse(a, x + rr * 0.15, y + rr * 0.2, rr * 0.8, rr * 0.75, 'rgba(0,0,0,.12)');
      ellipse(a, x - rr * 0.35, y - rr * 0.35, rr * 0.3, rr * 0.25, 'rgba(255,255,255,.75)');
      rect(a, x - 1.2, y - rr - 1.6, 2.4, 1.8, '#C9A24E');
    }
  });
  // gold star on top
  const sd = starN(cx, top + 4, 15, 6.2);
  fillPath(a, sd, linGrad(a, cx - 15, top - 10, cx + 15, top + 18, [[0, GOLD_HI], [0.5, '#F2C54E'], [1, GOLD_SH]]));
  fillPath(a, starN(cx, top + 4, 8, 3.4), '#FFF6D2');
  p.glowShape(new Path2D(sd), '#FFD866', 1);
  // gifts at the base
  [[cx - 74, 30, 22, CRIM[0], GOLD], [cx - 46, 22, 16, '#2F6FC9', '#F4EEDF'], [cx + 28, 34, 26, PINE[0], '#D8303C'], [cx + 62, 24, 18, '#E8B84A', CRIM[1]], [cx - 16, 20, 12, '#F4EEDF', CRIM[0]]].forEach(([x, w, h, col, rib]) => {
    const y = base - h + 2; rect(a, x, y, w, h, col); rect(a, x, y, w, 3, 'rgba(255,255,255,.18)'); rect(a, x + w / 2 - 1.8, y, 3.6, h, rib); rect(a, x, y + h * 0.45, w, 3, rib);
    fillPath(a, `M${x + w / 2},${y}c-6,-7 -10,-2 -6,1zM${x + w / 2},${y}c6,-7 10,-2 6,1z`, rib);
  });
}
function gazebo(p, cx, top, base) {
  const a = p.a, r = rng(61);
  const RW = 118, eave = top + 92, postTop = eave + 8, floor = base - 26;
  const xs = [cx - 104, cx - 64, cx + 64, cx + 104];         // visible octagon corners (front view)
  // dark interior with a warm wash (lantern light inside)
  fillPath(a, `M${xs[0]},${postTop}H${xs[3]}V${floor}H${xs[0]}Z`, linGrad(a, 0, postTop, 0, floor, [[0, '#2A1A24'], [1, '#3B2420']]));
  const inner = new Path2D(`M${xs[1]},${postTop + 4}H${xs[2]}V${floor}H${xs[1]}Z`);
  p.glowShape(inner, '#3A1C08', 0.9);
  // hanging lantern inside
  strokePath(a, `M${cx},${postTop}V${postTop + 14}`, '#1a1410', 1);
  p.light(cx, postTop + 22, 5, WARM, { twinkle: false, shape: `M${cx - 5},${postTop + 14}h10l2,14h-14z`, strength: 1 });
  // three carolers with songbooks
  [[cx - 34, 52], [cx, 58], [cx + 34, 50]].forEach(([x, hh], i) => {
    const B = floor, hy = B - hh;
    fillPath(a, `M${x - 13},${B}L${x - 11},${hy + 20}Q${x - 10},${hy + 12} ${x},${hy + 11}Q${x + 10},${hy + 12} ${x + 11},${hy + 20}L${x + 13},${B}Z`, NAVY);
    ellipse(a, x, hy + 4, 6.5, 7, NAVY);
    if (i === 1) fillPath(a, `M${x - 7},${hy}Q${x},${hy - 14} ${x + 12},${hy - 4}L${x + 7},${hy - 1}Z`, '#B3202E'), ellipse(a, x + 12, hy - 4, 2.4, 2.4, '#F4EEDF');
    else fillPath(a, `M${x - 7},${hy + 1}A7,7.5 0 0 1 ${x + 7},${hy + 1}Z`, i ? '#2F6FC9' : CRIM[0]);
    fillPath(a, `M${x - 8},${hy + 24}l8,-3l8,3v9l-8,-3l-8,3z`, '#F4EEDF');
    strokePath(a, `M${x},${hy + 21}v9`, '#BFAF8F', 0.6);
    // warm rim on the singers from the lantern
    strokePath(a, `M${x - 6},${hy - 2}A7,7 0 0 1 ${x + 6},${hy - 2}`, 'rgba(255,184,103,.8)', 0.8);
  });
  // posts
  xs.forEach((x, i) => { const w = i === 0 || i === 3 ? 6 : 8; rect(a, x - w / 2, postTop, w, floor - postTop, '#F1E9D8'); rect(a, x - w / 2, postTop, w * 0.35, floor - postTop, '#FFFFFF'); rect(a, x - w / 2 - 2, postTop, w + 4, 5, '#E4DAC4'); });
  // fretwork brackets
  for (let i = 0; i < 3; i++) { const x0 = xs[i], x1 = xs[i + 1]; strokePath(a, `M${x0 + 4},${postTop + 16}Q${(x0 + x1) / 2},${postTop - 2} ${x1 - 4},${postTop + 16}`, '#F1E9D8', 2.2); }
  // railing with balusters
  rect(a, xs[0], floor - 34, xs[3] - xs[0], 4, '#EFE6D4'); fillPath(a, `M${xs[0]},${floor - 34}q${(xs[3] - xs[0]) / 2},-3 ${xs[3] - xs[0]},0z`, SNOW);
  for (let x = xs[0] + 4; x < xs[3] - 2; x += 6.5) { if (x > xs[1] - 4 && x < xs[1] + 4 || x > xs[2] - 4 && x < xs[2] + 4) continue; if (Math.abs(x - cx) < 18) continue; rect(a, x - 1, floor - 30, 2.2, 28, '#E8DFCB'); }
  rect(a, xs[0], floor - 4, xs[3] - xs[0], 4, '#E1D7C1');
  // octagonal shingled roof: centre facet + two foreshortened side facets
  const apexY = top + 30;
  const left = `M${xs[0] - 14},${eave}L${xs[1] - 6},${eave}L${cx - 10},${apexY}Z`, right = `M${xs[3] + 14},${eave}L${xs[2] + 6},${eave}L${cx + 10},${apexY}Z`;
  const mid = `M${xs[1] - 6},${eave}L${xs[2] + 6},${eave}L${cx + 10},${apexY}L${cx - 10},${apexY}Z`;
  fillPath(a, left, '#5A3B2B'); fillPath(a, right, '#4A3024'); fillPath(a, mid, '#7A5640');
  // shingle courses
  for (let k = 1; k < 11; k++) {
    const t = k / 11, y = lerp(apexY, eave, t);
    const xl = lerp(cx - 10, xs[0] - 14, t), xm0 = lerp(cx - 10, xs[1] - 6, t), xm1 = lerp(cx + 10, xs[2] + 6, t), xr = lerp(cx + 10, xs[3] + 14, t);
    strokePath(a, `M${xl},${y}L${xm0},${y}`, 'rgba(30,18,10,.45)', 0.8, 'butt'); strokePath(a, `M${xm0},${y}L${xm1},${y}`, 'rgba(40,24,14,.4)', 0.8, 'butt'); strokePath(a, `M${xm1},${y}L${xr},${y}`, 'rgba(20,12,8,.5)', 0.8, 'butt');
    for (let x = xm0 + (k % 2) * 4; x < xm1; x += 8) strokePath(a, `M${x},${y}l0,${(eave - apexY) / 11}`, 'rgba(40,24,14,.25)', 0.6, 'butt');
  }
  // snow on the roof facets
  fillPath(a, `M${cx - 10},${apexY}L${cx + 10},${apexY}L${xs[2] + 6},${eave}L${xs[2] - 6},${eave - 6}Q${cx + 20},${apexY + 40} ${cx},${apexY + 26}Q${cx - 20},${apexY + 40} ${xs[1] + 6},${eave - 6}L${xs[1] - 6},${eave}Z`, 'rgba(238,242,250,.95)');
  fillPath(a, `M${xs[0] - 14},${eave}L${cx - 10},${apexY}L${cx - 14},${apexY + 10}Q${xs[0] + 20},${eave - 20} ${xs[0] - 8},${eave - 1}Z`, 'rgba(225,232,246,.9)');
  fillPath(a, `M${xs[3] + 14},${eave}L${cx + 10},${apexY}L${cx + 14},${apexY + 10}Q${xs[3] - 20},${eave - 20} ${xs[3] + 8},${eave - 1}Z`, 'rgba(205,215,236,.9)');
  // cupola + finial
  rect(a, cx - 12, apexY - 16, 24, 17, '#EFE6D4'); rect(a, cx - 3, apexY - 13, 6, 11, '#2A1A24');
  fillPath(a, `M${cx - 16},${apexY - 15}L${cx},${apexY - 30}L${cx + 16},${apexY - 15}Z`, '#5A3B2B'); fillPath(a, `M${cx - 16},${apexY - 15}L${cx},${apexY - 30}L${cx + 4},${apexY - 27}Q${cx - 6},${apexY - 20} ${cx - 12},${apexY - 15}Z`, SNOW);
  rect(a, cx - 1.2, top, 2.4, 14, GOLD); ellipse(a, cx, top + 1, 3.4, 3.4, GOLD); ellipse(a, cx - 1, top, 1.2, 1.2, GOLD_HI);
  // eave fascia + bulbs + garland with red bows
  rect(a, xs[0] - 14, eave, xs[3] - xs[0] + 28, 7, '#E9E0CC');
  for (let x = xs[0] - 10; x <= xs[3] + 10; x += 9) p.light(x, eave + 10, 2, '#FFE1A0');
  const gl = `M${xs[0] - 12},${eave + 4}Q${(xs[0] + xs[1]) / 2},${eave + 18} ${xs[1]},${eave + 6}Q${cx},${eave + 22} ${xs[2]},${eave + 6}Q${(xs[2] + xs[3]) / 2},${eave + 18} ${xs[3] + 12},${eave + 4}`;
  strokePath(a, gl, PINE[1], 4.5); strokePath(a, gl, '#2B8758', 1.8);
  [xs[1], xs[2]].forEach((x) => fillPath(a, `M${x},${eave + 6}l-6,-4l0,8zM${x},${eave + 6}l6,-4l0,8zM${x - 1},${eave + 7}l-3,9l2,0zM${x + 1},${eave + 7}l3,9l-2,0z`, CRIM[0]));
  // wreath on the front
  const wy = eave + 30;
  for (let i = 0; i < 12; i++) { const an = i / 12 * Math.PI * 2; ellipse(a, cx + Math.cos(an) * 7.5, wy + Math.sin(an) * 7.5, 3.4, 3.4, i % 2 ? PINE[0] : '#2B8758'); }
  fillPath(a, `M${cx},${wy + 7}l-6,-3v7zM${cx},${wy + 7}l6,-3v7z`, CRIM[0]);
  // brick plinth (the real gazebo sits on red pavers) + steps
  fillPath(a, `M${xs[0] - 10},${floor}H${xs[3] + 10}L${xs[3] + 14},${base}H${xs[0] - 14}Z`, '#8E4A36');
  for (let y = floor + 4; y < base; y += 4.5) strokePath(a, `M${xs[0] - 12},${y}H${xs[3] + 12}`, 'rgba(50,18,10,.4)', 0.5, 'butt');
  rect(a, cx - 28, floor + 6, 56, 6, '#A35A42'); rect(a, cx - 34, floor + 12, 68, 6, '#A35A42'); rect(a, cx - 40, floor + 18, 80, 8, '#A35A42');
  fillPath(a, `M${xs[0] - 12},${floor}q${(xs[3] - xs[0]) / 2 + 12},-3 ${xs[3] - xs[0] + 24},0z`, SNOW);
}
export function treegaz() {
  const W = 840, H = 300, p = new Piece('treegaz', W, H, 41), a = p.a;
  christmasTree(p, 140, 10, 276, 122);
  gazebo(p, 690, 12, 282);
  snowbank(a, W, H, 272, 6, 23);
  // a few lit lanterns on the snowbank in the open middle (low enough to keep the church clear)
  [[300, 278], [540, 278]].forEach(([x, y]) => { rect(a, x - 4, y - 14, 8, 2, '#1d1a22'); p.light(x, y - 7, 3.4, WARM, { twinkle: false, shape: `M${x - 3.5},${y - 12}h7v10h-7z`, strength: 0.9 }); rect(a, x - 4.5, y - 2, 9, 2, '#1d1a22'); });
  return p;
}

/* ======================================================================
   3  STRING LIGHTS + LAMP POSTS + IRON FENCE  860 × 265
   ====================================================================== */
export function lights() {
  const W = 860, H = 265, p = new Piece('lights', W, H, 81), a = p.a;
  const IRON = '#17151F', cols = ['#FFE3A0', '#FF4D4D', '#45D27F', '#FFB43C', '#5C9DFF'];
  const PL = 18, PR = W - 18;
  // three catenary strings of C7 bulbs (sags 120, 74, 44)
  [[30, 120], [92, 74], [150, 44]].forEach(([y0, sag], si) => {
    const yAt = (x) => { const t = (x - PL) / (PR - PL); return y0 + 4 * sag * t * (1 - t); };
    let d = `M${PL},${y0}`; for (let i = 1; i <= 120; i++) { const x = lerp(PL, PR, i / 120); d += `L${x.toFixed(2)},${yAt(x).toFixed(2)}`; }
    thin(p, (x) => strokePath(x, d, '#1B1A24', 1.6));
    let k = 0;
    for (let x = PL + 24; x < PR - 12; x += 30, k++) {
      const y = yAt(x), ci = (k + si * 2) % 5, col = cols[ci];
      thin(p, (c) => { rect(c, x - 1.6, y, 3.2, 4.2, '#1E3A2A'); });
      const bulb = `M${x},${y + 13.5}C${x - 3.6},${y + 10} ${x - 3.2},${y + 5} ${x - 2.2},${y + 4}L${x + 2.2},${y + 4}C${x + 3.2},${y + 5} ${x + 3.6},${y + 10} ${x},${y + 13.5}Z`;
      thin(p, (c) => fillPath(c, bulb, col));
      p.light(x, y + 8.5, 2.6, col, { shape: bulb, core: '#FFFDF0', emR: 3 });
    }
  });
  // Victorian lamp posts with glowing lanterns
  for (const x of [PL, PR]) {
    thin(p, (c) => {
      rect(c, x - 2.4, 30, 4.8, 220, IRON);
      fillPath(c, `M${x - 9},252L${x - 6},236L${x - 3.5},226H${x + 3.5}L${x + 6},236L${x + 9},252Z`, IRON);
      rect(c, x - 4, 150, 8, 4, IRON); rect(c, x - 3.4, 92, 6.8, 3, IRON);
      strokePath(c, `M${x - 3},36Q${x - 10},40 ${x - 8},48M${x + 3},36Q${x + 10},40 ${x + 8},48`, IRON, 1.4);
      fillPath(c, `M${x - 10},12L${x},2L${x + 10},12Z`, IRON); ellipse(c, x, 1.5, 2, 2, IRON);
      rect(c, x - 9, 11, 18, 3, IRON); rect(c, x - 7, 32, 14, 3, IRON);
    });
    const lan = `M${x - 7.5},14L${x + 7.5},14L${x + 6},32L${x - 6},32Z`;
    fillPath(a, lan, '#FFDC90');
    p.light(x, 23, 5, '#FFD27A', { shape: lan, twinkle: false, strength: 1 });
    thin(p, (c) => strokePath(c, `M${x},14V32M${x - 7},22H${x + 7}`, IRON, 1, 'butt'));
  }
  // black iron picket fence (photo) with snow on the rails and warm mini-lights draped along it
  const fTop = 214, fBot = 248;
  thin(p, (c) => {
    rect(c, 0, fTop + 4, W, 2.4, IRON); rect(c, 0, fBot - 6, W, 2.4, IRON);
    for (let x = 4; x < W; x += 6.5) { rect(c, x - 0.8, fTop, 1.6, fBot - fTop, IRON); fillPath(c, `M${x - 1.6},${fTop + 1}L${x},${fTop - 4}L${x + 1.6},${fTop + 1}Z`, IRON); }
    for (let x = 60; x < W - 40; x += 124) { rect(c, x - 2.4, fTop - 4, 4.8, fBot - fTop + 6, IRON); ellipse(c, x, fTop - 6, 3, 3, IRON); }
  });
  strokePath(a, `M0,${fTop + 3.6}H${W}`, SNOW, 1.2, 'butt'); strokePath(a, `M0,${fBot - 6.4}H${W}`, SNOW, 1, 'butt');
  for (let x0 = 0; x0 < W; x0 += 124) {
    const x1 = Math.min(W, x0 + 124), sw = `M${x0},${fTop + 3}Q${(x0 + x1) / 2},${fTop + 22} ${x1},${fTop + 3}`;
    thin(p, (c) => strokePath(c, sw, '#2A2A22', 0.8));
    for (let t = 0.05; t < 1; t += 0.1) { const xx = lerp(x0, x1, t), yy = fTop + 3 + 4 * t * (1 - t) * 19 * 0.5 * 2; p.light(xx, yy + 1, 1.3, '#FFE6A8'); thin(p, (c) => ellipse(c, xx, yy + 1, 1.3, 1.3, '#FFE6A8')); }
  }
  // low snowy hedge between the post bases = base strip (fully opaque)
  const rr = rng(83);
  for (let x = 0; x < W; x += 9) ellipse(a, x, 252 + rr() * 2, 9 + rr() * 5, 5 + rr() * 3, rr() < 0.5 ? PINE[1] : '#1C5E3D');
  snowbank(a, W, H, 254, 3.5, 31);
  return p;
}

/* ======================================================================
   4  HOT COCOA + TAMALES market huts  780 × 185  (joined by a 16 u snowbank)
   ====================================================================== */
function hut(p, ox, title, awn, kind, seed) {
  const a = p.a, r = rng(seed), w = 240;
  a.save(); a.translate(ox, 0);
  const WOOD_D = '#4E2E1B', WOOD = '#7A4A2A', WOOD_L = '#A8703F';
  // back wall (planks) with a warm wash from the stall lantern
  rect(a, 8, 52, w - 16, 118, WOOD_D);
  for (let y = 58; y < 170; y += 9) { rect(a, 8, y, w - 16, 1.1, '#3A2214'); for (let x = 8 + (y % 18 ? 0 : 30); x < w - 8; x += 60) rect(a, x, y - 8, 0.9, 8, '#3A2214'); }
  a.restore();
  p.glowShape(new Path2D(`M${ox + 12},82h${w - 24}v52h${-(w - 24)}z`), '#2C1306', 1);
  a.save(); a.translate(ox, 0);
  // gable roof with deep snow and icicles
  const roof = `M-6,54L${w / 2},4L${w + 6},54L${w + 6},60L${w / 2},12L-6,60Z`;
  fillPath(a, `M10,54L${w / 2},12L${w - 10},54Z`, '#5A361F');
  for (let x = 14; x < w - 10; x += 7) { const yTop = 54 - (1 - Math.abs(x - w / 2) / (w / 2 - 10)) * 42; if (yTop < 54) rect(a, x, Math.max(12, yTop), 0.9, 54 - Math.max(12, yTop), '#40261A'); }
  fillPath(a, roof, '#3B2416');
  fillPath(a, `M-10,56L${w / 2},0L${w + 10},56L${w + 4},58Q${w - 30},${38} ${w / 2 + 20},${18}Q${w / 2},${12} ${w / 2 - 20},${18}Q30,38 -4,58Z`, SNOW);
  for (let k = 0; k < 9; k++) { const x = -2 + r() * 14 + (k > 4 ? w - 14 : 0) + (k % 5) * 0; const ix = k < 5 ? -4 + k * 3.5 : w - 10 + (k - 5) * 3.5; fillPath(a, `M${ix},57l1.4,${5 + r() * 6}l1.4,${-(5 + r() * 6)}z`, '#E2EAF7'); void x; }
  // sign board on the gable front (Cinzel 700, #6A1520)
  a.font = `700 13.5px ${FC}`; const tw = a.measureText(title).width, sw = Math.max(112, Math.min(168, tw + 26)), fs = Math.min(13.5, 13.5 * (sw - 22) / tw), sx = w / 2 - sw / 2;
  rrect(a, sx, 26, sw, 26, 3, '#5A1A1A'); rrect(a, sx + 2, 28, sw - 4, 22, 2, '#F6ECD6');
  strokePath(a, `M${sx + 5},31h${sw - 10}v16h${-(sw - 10)}z`, 'rgba(106,21,32,.4)', 0.6);
  a.font = `700 ${fs.toFixed(2)}px ${FC}`; a.textAlign = 'center'; a.textBaseline = 'alphabetic'; a.fillStyle = '#6A1520';
  a.fillText(title, w / 2, 39 + fs * 0.38);
  // scalloped striped awning
  const aw = new Path2D(); aw.moveTo(-2, 58); aw.lineTo(w + 2, 58); aw.lineTo(w + 2, 78); for (let x = w + 2; x > 0; x -= 18.5) aw.arc(x - 9.25, 78, 9.25, 0, Math.PI, false); aw.closePath();
  fillPath(a, aw, awn);
  a.save(); a.clip(aw); for (let x = -2; x < w + 2; x += 37) rect(a, x + 18.5, 56, 18.5, 34, '#F6EFE2'); rect(a, -2, 58, w + 4, 3, 'rgba(255,255,255,.7)'); rect(a, -2, 72, w + 4, 16, 'rgba(0,0,0,.08)'); a.restore();
  a.restore();
  for (let x = ox + 7; x < ox + w; x += 18.5) p.light(x, 90, 2.1, '#FFE0A0');
  a.save(); a.translate(ox, 0);
  // hanging lantern
  strokePath(a, `M${w / 2},86V96`, '#1a1410', 1);
  a.restore();
  p.light(ox + w / 2, 104, 5, WARM, { twinkle: false, shape: `M${ox + w / 2 - 5},96h10l1.5,15h-13z`, strength: 1 });
  a.save(); a.translate(ox, 0);
  fillPath(a, `M${w / 2 - 6},96h12l-6,-4z`, '#1d1a22'); rect(a, w / 2 - 6.5, 111, 13, 2, '#1d1a22');
  // stall wares
  if (kind === 'cocoa') {
    rrect(a, 34, 104, 36, 30, 4, '#B8BCC8'); rect(a, 34, 104, 8, 30, '#D9DCE4'); rrect(a, 30, 100, 44, 6, 2, '#D9DCE4'); rect(a, 47, 94, 10, 6, '#8E93A3');
    strokePath(a, `M44,96c-6,-8 6,-12 0,-22M58,94c-6,-8 6,-12 0,-22`, 'rgba(246,240,230,.9)', 2.2);
    [[150, '#C8202E'], [170, '#F3E9D2'], [190, PINE[0]]].forEach(([x, col]) => { rrect(a, x, 118, 15, 16, 2, col); strokePath(a, `M${x + 15},121a5,5 0 0 1 0,10`, col, 2.6); fillPath(a, `M${x + 1},118q6.5,-4 13,0z`, '#5B3320'); });
    rrect(a, 98, 106, 22, 28, 4, 'rgba(225,235,245,.9)'); for (let k = 0; k < 7; k++) rrect(a, 101 + (k % 3) * 6, 112 + Math.floor(k / 3) * 7, 5, 5, 1.5, '#FFFFFF'); rect(a, 98, 104, 22, 4, '#C9A24E');
    rrect(a, 186, 64, 0, 0, 0, '#000');
  } else {
    // Christmas market stall: hanging wreaths, ornaments in baskets, wrapped gifts, candles
    for (const [x, y] of [[44, 100], [76, 96]]) { strokePath(a, `M${x},86V${y - 9}`, '#1a1410', 0.8); for (let i = 0; i < 10; i++) { const an = i / 10 * Math.PI * 2; ellipse(a, x + Math.cos(an) * 7, y + Math.sin(an) * 7, 3, 3, i % 2 ? PINE[0] : '#2B8758'); } fillPath(a, `M${x},${y + 7}l-5,-3v6zM${x},${y + 7}l5,-3v6z`, CRIM[0]); }
    [[150, 120, 22, 14, '#C8202E', '#E8C574'], [174, 116, 18, 18, '#2F6FC9', '#F4EEDF'], [194, 122, 20, 12, '#E8B84A', '#B3202E']].forEach(([x, y, gw, gh, col, rib]) => { rect(a, x, y, gw, gh, col); rect(a, x + gw / 2 - 1.5, y, 3, gh, rib); rect(a, x, y + gh * 0.45, gw, 2.4, rib); fillPath(a, `M${x + gw / 2},${y}c-5,-6 -8,-2 -5,1zM${x + gw / 2},${y}c5,-6 8,-2 5,1z`, rib); });
    for (const bx of [36, 92]) { fillPath(a, `M${bx - 16},120h32l-3,13h-26z`, '#9C6B3A'); strokePath(a, `M${bx - 15},125h30M${bx - 14},129h28`, '#6B4423', 0.8); ['#C8202E', '#E8B84A', '#DDE3EE', '#2F6FC9', '#45A35F', '#C8202E'].forEach((col, i) => { const ox = bx - 11 + i * 4.4, oy = 117 + (i % 2) * 1.5; ellipse(a, ox, oy, 3, 3, col); ellipse(a, ox - 1, oy - 1, 0.9, 0.9, 'rgba(255,255,255,.7)'); }); }
    for (const x of [124, 132]) { rect(a, x - 2.4, 120 - (x - 120), 4.8, 14 + (x - 120), '#F1E4C8'); p.light(x, 115 - (x - 120), 1.6, '#FFD27A', { twinkle: false, strength: 0.8 }); }
  }
  // corner posts
  rect(a, 0, 54, 9, 118, '#2F1C10'); rect(a, w - 9, 54, 9, 118, '#2F1C10'); rect(a, 2, 54, 2.5, 118, '#4A2E1A'); rect(a, w - 7, 54, 2.5, 118, '#4A2E1A');
  // counter with garland, berries and a few bulbs
  rect(a, 4, 134, w - 8, 38, WOOD); for (let x = 8; x < w - 8; x += 15) rect(a, x, 142, 1.2, 30, '#5E3720');
  rect(a, 0, 132, w, 8, WOOD_L); rect(a, 0, 132, w, 2, '#C08850'); fillPath(a, `M0,132q${w / 2},-3 ${w},0z`, SNOW);
  const gs = `M2,142Q${w / 4},160 ${w / 2},142Q${w * 3 / 4},160 ${w - 2},142`;
  strokePath(a, gs, PINE[1], 6.5); strokePath(a, gs, '#2B8758', 2.6);
  [20, 60, 100, 140, 180, 220].forEach((x, i) => { ellipse(a, x, 146 + (i % 2) * 6, 2.4, 2.4, '#D02A3A'); ellipse(a, x + 3, 147 + (i % 2) * 6, 2, 2, '#B81B28'); });
  [[w / 2, 142]].forEach(([x, y]) => fillPath(a, `M${x},${y}l-8,-5v10zM${x},${y}l8,-5v10z`, CRIM[0]));
  a.restore();
}
export function booths() {
  const W = 780, H = 185, p = new Piece('booths', W, H, 97), a = p.a;
  hut(p, 14, 'Hot Cocoa', CRIM[0], 'cocoa', 131);
  hut(p, 526, 'Christmas Market', PINE[0], 'market', 517);
  snowbank(a, W, H, 169, 3.5, 41);
  return p;
}

/* ======================================================================
   5  CROWD of families  800 × 148  (centre gap 45–57 % for the church door)
   ====================================================================== */
// A natural standing silhouette built from smooth curves; arms merge into the coat outline
// unless lifted. Returns separate sub-shapes (filled one by one so they union cleanly).
function person(x, B, H, o = {}) {
  const kid = H < 90, k = H, top = B - H;
  const headH = k * (kid ? 0.19 : 0.135), headW = headH * 0.82, hy = top + headH * 0.55;
  const shY = top + headH + k * 0.045, shW = k * (kid ? 0.15 : 0.135) * (o.w ?? 1);
  const hip = top + k * 0.53, hem = top + k * (o.coat ?? (kid ? 0.62 : 0.66)), hemW = shW * (o.dress ? 1.25 : 1.04);
  const legW = shW * 0.42, footY = B;
  const shapes = [];
  // head
  shapes.push(`M${x + headW / 2},${hy}C${x + headW / 2},${hy - headH * 0.62} ${x - headW / 2},${hy - headH * 0.62} ${x - headW / 2},${hy}C${x - headW / 2},${hy + headH * 0.55} ${x - headW * 0.2},${hy + headH * 0.62} ${x},${hy + headH * 0.6}C${x + headW * 0.2},${hy + headH * 0.62} ${x + headW / 2},${hy + headH * 0.55} ${x + headW / 2},${hy}Z`);
  // neck + torso/coat with arms hugging the sides
  const armOut = (sg, lift) => lift > 0;
  let d = `M${x - headW * 0.22},${hy + headH * 0.3}L${x - headW * 0.24},${shY - k * 0.01}`;
  d += `C${x - shW * 0.6},${shY - k * 0.008} ${x - shW},${shY} ${x - shW * 1.02},${shY + k * 0.06}`;
  if (!armOut(-1, o.armL ?? 0)) d += `C${x - shW * 1.12},${shY + k * 0.2} ${x - shW * 1.14},${hip} ${x - shW * 1.08},${hip + k * 0.04}C${x - shW * 1.06},${hip + k * 0.07} ${x - shW * 0.94},${hip + k * 0.07} ${x - shW * 0.93},${hip + k * 0.03}`;
  d += `L${x - hemW},${hem}L${x - legW * 1.9},${hem}L${x - legW * 1.75},${footY - k * 0.02}L${x - legW * 2.3},${footY}L${x - legW * 0.35},${footY}L${x - legW * 0.3},${hem + k * 0.04}`;
  d += `L${x + legW * 0.3},${hem + k * 0.04}L${x + legW * 0.35},${footY}L${x + legW * 2.3},${footY}L${x + legW * 1.75},${footY - k * 0.02}L${x + legW * 1.9},${hem}L${x + hemW},${hem}`;
  if (!armOut(1, o.armR ?? 0)) d += `L${x + shW * 0.93},${hip + k * 0.03}C${x + shW * 0.94},${hip + k * 0.07} ${x + shW * 1.06},${hip + k * 0.07} ${x + shW * 1.08},${hip + k * 0.04}C${x + shW * 1.14},${hip} ${x + shW * 1.12},${shY + k * 0.2} ${x + shW * 1.02},${shY + k * 0.06}`;
  else d += `L${x + shW * 0.95},${shY + k * 0.12}L${x + shW * 1.02},${shY + k * 0.06}`;
  d += `C${x + shW},${shY} ${x + shW * 0.6},${shY - k * 0.008} ${x + headW * 0.24},${shY - k * 0.01}L${x + headW * 0.22},${hy + headH * 0.3}Z`;
  if (armOut(-1, o.armL ?? 0)) d = d.replace(`${x - shW * 1.02},${shY + k * 0.06}`, `${x - shW * 1.02},${shY + k * 0.06}L${x - shW * 0.95},${shY + k * 0.12}`);
  shapes.push(d);
  // lifted arms: a tapered limb from the shoulder to a hand
  const limb = (sg, lift) => {
    const ax = x + sg * shW * 0.9, ay = shY + k * 0.05, L = k * (kid ? 0.34 : 0.33), an = Math.PI / 2 - sg * (lift * 1.9) - (sg < 0 ? 0 : 0);
    const ex = ax + Math.cos(Math.PI / 2 + sg * lift * 1.9 * -1) * 0 + sg * Math.sin(lift * 1.9) * L, ey = ay + Math.cos(lift * 1.9) * L, t = k * 0.032;
    void an; const nx = (ey - ay) / L * t, ny = -(ex - ax) / L * t;
    return `M${ax + nx * 1.3},${ay + ny * 1.3}L${ex + nx * 0.8},${ey + ny * 0.8}C${ex + nx * 2},${ey + ny * 2} ${ex - nx * 2},${ey - ny * 2} ${ex - nx * 0.8},${ey - ny * 0.8}L${ax - nx * 1.3},${ay - ny * 1.3}Z`;
  };
  if (o.armL) shapes.push(limb(-1, o.armL));
  if (o.armR) shapes.push(limb(1, o.armR));
  const r = headW / 2, hat = o.hat;
  if (hat === 'beanie' || hat === 'pom') shapes.push(`M${x - r * 1.08},${hy - r * 0.05}C${x - r * 1.15},${hy - r * 1.75} ${x + r * 1.15},${hy - r * 1.75} ${x + r * 1.08},${hy - r * 0.05}Z`);
  if (hat === 'pom') shapes.push(`M${x + r * 0.45},${hy - r * 1.45}a${r * 0.45},${r * 0.45} 0 1,0 ${-r * 0.9},0a${r * 0.45},${r * 0.45} 0 1,0 ${r * 0.9},0Z`);
  if (hat === 'cowboy') { shapes.push(`M${x - r * 2.3},${hy - r * 0.55}Q${x - r * 2.2},${hy - r * 0.15} ${x},${hy - r * 0.28}Q${x + r * 2.2},${hy - r * 0.15} ${x + r * 2.3},${hy - r * 0.55}Q${x},${hy - r * 0.9} ${x - r * 2.3},${hy - r * 0.55}Z`); shapes.push(`M${x - r * 0.98},${hy - r * 0.55}Q${x - r * 1.1},${hy - r * 2.05} ${x},${hy - r * 1.55}Q${x + r * 1.1},${hy - r * 2.05} ${x + r * 0.98},${hy - r * 0.55}Z`); }
  if (hat === 'santa') { shapes.push(`M${x - r * 1.12},${hy - r * 0.15}Q${x - r * 0.2},${hy - r * 2.7} ${x + r * 2.1},${hy - r * 0.8}L${x + r * 1.12},${hy - r * 0.15}Z`); shapes.push(`M${x + r * 2.55},${hy - r * 0.8}a${r * 0.42},${r * 0.42} 0 1,0 ${-r * 0.84},0a${r * 0.42},${r * 0.42} 0 1,0 ${r * 0.84},0Z`); }
  if (hat === 'bun') shapes.push(`M${x + r * 0.55},${hy - r * 1.05}a${r * 0.55},${r * 0.55} 0 1,0 ${-r * 1.1},0a${r * 0.55},${r * 0.55} 0 1,0 ${r * 1.1},0Z`);
  if (hat === 'pony') shapes.push(`M${x + r * 0.7},${hy - r * 0.5}Q${x + r * 2.0},${hy + r * 0.1} ${x + r * 1.5},${hy + r * 2.0}Q${x + r * 1.35},${hy + r * 0.8} ${x + r * 0.5},${hy + r * 0.3}Z`);
  if (hat === 'scarf') shapes.push(`M${x - headW * 0.4},${shY - k * 0.02}h${headW * 0.8}v${k * 0.05}h${-headW * 0.8}Z M${x + headW * 0.1},${shY}l${k * 0.03},${k * 0.12}l${k * 0.02},0l${-k * 0.01},${-k * 0.12}Z`);
  const handL = o.armL ? null : [x - shW * 1.0, hip + k * 0.05], handR = o.armR ? null : [x + shW * 1.0, hip + k * 0.05];
  const liftHand = (sg, lift) => [x + sg * shW * 0.9 + sg * Math.sin(lift * 1.9) * k * 0.33, shY + k * 0.05 + Math.cos(lift * 1.9) * k * 0.33];
  return { shapes, hy, headH, shY, hand: { L: handL || liftHand(-1, o.armL), R: handR || liftHand(1, o.armR) } };
}
function seated(x, B, H, sg) {
  // sg = +1 faces right. Person on a café chair.
  const k = H, headH = k * 0.135, hy = B - k + headH * 0.55, shY = B - k + headH + k * 0.045, seat = B - k * 0.34, sw = k * 0.13;
  const shapes = [];
  shapes.push(`M${x + headH * 0.41},${hy}a${headH * 0.41},${headH * 0.47} 0 1,0 ${-headH * 0.82},0a${headH * 0.41},${headH * 0.47} 0 1,0 ${headH * 0.82},0Z`);
  shapes.push(`M${x - sw},${shY + k * 0.05}C${x - sw},${shY} ${x + sw},${shY} ${x + sw},${shY + k * 0.05}L${x + sw * 1.05},${seat}L${x + sg * k * 0.3},${seat}L${x + sg * k * 0.32},${B}L${x + sg * k * 0.22},${B}L${x + sg * k * 0.2},${seat + k * 0.08}L${x - sw * 1.05},${seat + k * 0.08}Z`);
  shapes.push(`M${x + sg * sw * 0.6},${shY + k * 0.08}L${x + sg * k * 0.32},${seat - k * 0.12}l${sg * 2},${3}L${x + sg * sw * 0.3},${shY + k * 0.16}Z`);
  // chair: back post + seat + legs
  const cb = x - sg * sw * 1.25;
  shapes.push(`M${cb - 1.4},${seat - k * 0.3}h2.8v${k * 0.34 + (B - seat)}h-2.8Z M${cb},${seat + k * 0.06}h${sg * k * 0.24}v2.6h${-sg * k * 0.24}Z M${x + sg * k * 0.18},${seat + k * 0.08}h2.4v${B - seat - k * 0.08}h-2.4Z`);
  return shapes;
}
export function crowd() {
  const W = 800, H = 148, B = 140, p = new Piece('crowd', W, H, 51), a = p.a;
  const sil = [], balloons = [], links = [];
  const P = (x, hh, o) => { const r = person(x, B, hh, o); sil.push(...r.shapes); return r; };
  const table = (tx) => sil.push(`M${tx - 25},${B - 47}Q${tx},${B - 51} ${tx + 25},${B - 47}L${tx + 25},${B - 44}Q${tx},${B - 47} ${tx - 25},${B - 44}Z`, `M${tx - 2},${B - 45}h4v43h-4Z`, `M${tx - 13},${B - 3}Q${tx},${B - 6} ${tx + 13},${B - 3}v3h-26Z`);
  // ---- left of the gap ----
  P(20, 118, { hat: 'beanie' });
  const k1 = P(44, 66, { hat: 'pom', armR: 1.05 }); balloons.push([60, B - 66 - 42, '#D8303C', k1.hand.R]);
  const m1 = P(76, 132, { hat: 'scarf', armL: 0.35 }); links.push([m1.hand.L, k1.hand.L ?? k1.hand.R]);
  table(146); sil.push(...seated(118, B, 96, 1), ...seated(174, B, 92, -1));
  P(214, 124, { hat: 'pony', w: 0.92, dress: true });
  // dad with a child on his shoulders
  const dad = person(254, B, 112, { hat: '', armL: 0.62, armR: 0.62 }); sil.push(...dad.shapes);
  const kidFeet = B - 112 + 44, ks = person(254, kidFeet, 54, { hat: 'pom', armL: 2.1, armR: 1.9, coat: 0.72 });
  sil.push(...ks.shapes);
  P(292, 116, { hat: 'beanie' });
  const k3 = P(320, 74, { hat: 'bun' });
  const m3 = P(346, 112, { hat: '', w: 0.9, dress: true }); links.push([k3.hand.R, m3.hand.L]);
  // ---- right of the gap (church door shows through 45–57 %) ----
  P(472, 128, { hat: 'cowboy' });
  const w2 = P(504, 118, { hat: '', w: 0.94, dress: true });
  const k2 = P(530, 64, { hat: 'pom', armR: 1.1 }); balloons.push([546, B - 64 - 44, '#F2C14E', k2.hand.R]); links.push([w2.hand.R, k2.hand.L]);
  P(566, 134, { hat: 'beanie' });
  table(630); sil.push(...seated(658, B, 90, -1));
  P(694, 124, { hat: 'santa' });
  const k4 = P(724, 82, { hat: 'beanie' });
  const m4 = P(754, 130, { hat: 'scarf', armR: 0.25 }); links.push([k4.hand.R, m4.hand.L]);
  // small dog on a lead
  sil.push(`M770,${B - 15}q-2,-9 8,-10h13q5,-7 10,-4l3,5q-1,4 -5,4l-2,3v17h-3v-11h-13v11h-3v-12q-6,-1 -8,-3Z`, `M771,${B - 14}q-7,-5 -5,-12l2,0q-1,6 4,9Z`);
  links.push([m4.hand.R, [800, B - 12]]);
  const fillAll = (col) => sil.forEach((d) => fillPath(a, d, col));
  // warm top rim (#FFB867) then the navy silhouette offset down by the rim width
  a.save(); a.translate(0, -0.7); fillAll('#FFB867'); a.restore();
  fillAll(NAVY);
  links.forEach(([h1, h2]) => strokePath(a, `M${h1[0]},${h1[1]}Q${(h1[0] + h2[0]) / 2},${Math.max(h1[1], h2[1]) + 5} ${h2[0]},${h2[1]}`, NAVY, 2.6));
  balloons.forEach(([bx, by, col, hand]) => {
    strokePath(a, `M${hand[0]},${hand[1]}Q${bx + 6},${by + 34} ${bx},${by + 14}`, '#E9DCC0', 0.8);
    ellipse(a, bx, by, 9.5, 11.5, col); fillPath(a, `M${bx - 2},${by + 11}l2,3l2,-3z`, col); ellipse(a, bx - 3.5, by - 4.5, 2.6, 3.6, 'rgba(255,255,255,.45)');
  });
  snowbank(a, W, H, B + 1, 2, 61);
  return p;
}

/* ======================================================================
   6  TITLE RIBBON BANNER  580 × 122
   ====================================================================== */
function holly(x, cx, cy, s, flip = 1) {
  x.save(); x.translate(cx, cy); x.scale(s * flip, s);
  const leaf = (rot, col) => { x.save(); x.rotate(rot); let d = 'M0,0'; const n = 4; for (let i = 1; i <= n; i++) { const t = i / n; d += `Q${t * 26 - 3},${-9 + (i % 2 ? 0 : 2)} ${t * 26},${-3 * Math.sin(t * Math.PI)}`; } d += 'Q13,6 0,0Z'; fillPath(x, d, col); strokePath(x, 'M1,-0.5Q13,-3 25,-1', 'rgba(255,255,255,.25)', 0.6); x.restore(); };
  leaf(-2.6, PINE[1]); leaf(-0.5, PINE[0]); leaf(-1.55, '#2B8758');
  [[-3, -3], [3, -4.5], [0, 1.6]].forEach(([dx, dy]) => { ellipse(x, dx, dy, 3.6, 3.6, '#C8202E'); ellipse(x, dx - 1, dy - 1.2, 1, 1, 'rgba(255,255,255,.7)'); });
  x.restore();
}
export function banner() {
  const W = 580, H = 122, p = new Piece('banner', W, H, 71), a = p.a;
  const L0 = 62, R0 = 518, cx = 290, topAt = (x) => 38 - 16 * (1 - ((x - cx) / (R0 - cx)) ** 2), BH = 64;
  // base: a pine garland along the bottom (the hinge strip, fully opaque)
  const rr = rng(73);
  rect(a, 0, 108, W, 14, '#174F35');
  for (let x = 0; x < W; x += 3.5) { const y = 108 + rr() * 12; strokePath(a, `M${x},${y}l${(rr() - 0.5) * 8},${-3 - rr() * 5}`, rr() < 0.5 ? '#2B8758' : '#1F6B45', 1.3); }
  for (let x = 6; x < W; x += 22) ellipse(a, x + rr() * 8, 112 + rr() * 6, 2.2, 2.2, '#C8202E');
  for (let x = 4; x < W; x += 16) p.light(x + rr() * 6, 116 + rr() * 3, 1.4, '#FFE2A2');
  // folded tails behind each end, notched
  const tail = (sg) => {
    const xo = sg < 0 ? L0 + 26 : R0 - 26, xe = sg < 0 ? 4 : W - 4, y0 = topAt(xo) + 22, y1 = y0 + 52;
    fillPath(a, `M${xo},${y0}L${xe},${y0 + 4}L${xe + sg * -22},${(y0 + y1) / 2 + 2}L${xe},${y1}L${xo},${y1 - 2}Z`, linGrad(a, 0, y0, 0, y1, [[0, '#7E1220'], [1, '#5C0A16']]));
    fillPath(a, `M${xo},${y1 - 2}L${xo + sg * -14},${y1 - 2}L${sg < 0 ? L0 + 6 : R0 - 6},${topAt(sg < 0 ? L0 : R0) + BH}Z`, '#3F0710');
    strokePath(a, `M${xo},${y0 + 4}L${xe + sg * -4},${y0 + 7}M${xo},${y1 - 6}L${xe + sg * -4},${y1 - 4}`, 'rgba(232,197,116,.6)', 0.9);
  };
  tail(-1); tail(1);
  // main arched band
  let d = `M${L0},${topAt(L0)}`; for (let i = 1; i <= 60; i++) { const x = lerp(L0, R0, i / 60); d += `L${x.toFixed(1)},${topAt(x).toFixed(2)}`; }
  for (let i = 60; i >= 0; i--) { const x = lerp(L0, R0, i / 60); d += `L${x.toFixed(1)},${(topAt(x) + BH).toFixed(2)}`; } d += 'Z';
  const band = new Path2D(d);
  fillPath(a, band, linGrad(a, 0, 20, 0, 100, [[0, '#C42636'], [0.55, '#A81E2C'], [1, '#7E1220']]));
  // satin sheen bands and fabric folds as pigment variation
  a.save(); a.clip(band);
  for (let i = 0; i < 6; i++) { const x = lerp(L0, R0, (i + 0.5) / 6); ellipse(a, x, topAt(x) + BH * 0.35, 30, 50, `rgba(255,120,130,${0.04 + (i % 2) * 0.03})`); }
  a.restore();
  // thin gold rule lines inside the top and bottom edges
  const rule = (off) => { let s = ''; for (let i = 0; i <= 60; i++) { const x = lerp(L0 + 8, R0 - 8, i / 60); s += (i ? 'L' : 'M') + x.toFixed(1) + ',' + (topAt(x) + off).toFixed(2); } return s; };
  const gg = linGrad(a, L0, 0, R0, 0, [[0, GOLD_SH], [0.3, '#FBE7A8'], [0.55, '#D8AD52'], [0.8, '#FFF0BF'], [1, GOLD_SH]]);
  strokePath(a, rule(5), gg, 1.4); strokePath(a, rule(BH - 5), gg, 1.4);
  // lettering - "Christmas" (Cinzel Decorative 700, gold gradient, 3 u outline) and "at Heritage Park"
  const gold = (x) => linGrad(x, 0, -30, 0, 4, [[0, '#FFF3C4'], [0.45, '#E4B85A'], [0.55, '#B98431'], [1, '#F4D98D']]);
  // each line runs on a baseline parallel to the ribbon (a parabola = an exact quadratic Bézier),
  // sized to fit inside the gold rules with clear margins
  const along = (x0, x1, off) => { const e0 = topAt(x0) + off, e1 = topAt(x1) + off, mid = topAt(cx) + off; return [[x0, e0], [cx, 2 * mid - (e0 + e1) / 2], [x1, e1]]; };
  const fit = (text, px, maxW, track) => { a.font = `700 ${px}px ${FT}`; const w = a.measureText(text).width + track * (text.length - 1); return Math.min(px, px * maxW / w); };
  const fsT = fit('Christmas', 30, 290, 0.6);
  const t1 = along(130, 450, 34); curveText(a, 'Christmas', t1[0], t1[1], t1[2], `700 ${fsT.toFixed(2)}px ${FT}`, gold, '#4A0610', 2.4, 0.6);
  const t2 = along(180, 400, 54); curveText(a, 'at Heritage Park', t2[0], t2[1], t2[2], `italic 600 17px ${FI}`, '#FBECC4', null, 0, 0.5);
  // holly sprigs at both ends
  holly(a, L0 + 16, topAt(L0) + 20, 0.95, 1);
  holly(a, R0 - 16, topAt(R0) + 20, 0.95, -1);
  return p;
}

/* ======================================================================
   TITLE SCROLL  860 × 240  (rises above the scene once the book is open, unrolls from the middle)
   ====================================================================== */
export const TITLE_LINE1 = 'Church of the Crossroads';
export function titleScroll() {
  const W = 860, H = 240, p = new Piece('title', W, H, 91), a = p.a, cx = W / 2;
  const foil = mk(p.W, p.H), f = foil.getContext('2d'); f.scale(PX, PX); f.fillStyle = '#000'; f.fillRect(0, 0, W, H);
  const both = (fn) => { fn(a); fn(f); };
  const top = (x) => 16 - 9 * Math.sin(Math.PI * x / W), bot = (x) => 224 + 7 * Math.sin(Math.PI * x / W);
  let d = `M0,${top(0)}`; for (let i = 1; i <= 60; i++) { const x = W * i / 60; d += `L${x.toFixed(1)},${top(x).toFixed(2)}`; }
  for (let i = 60; i >= 0; i--) { const x = W * i / 60; d += `L${x.toFixed(1)},${bot(x).toFixed(2)}`; } d += 'Z';
  const band = new Path2D(d);
  fillPath(a, band, linGrad(a, 0, 0, 0, H, [[0, '#B61F30'], [0.5, '#9A1828'], [1, '#6E0F1B']]));
  a.save(); a.clip(band);
  for (let i = 0; i < 9; i++) { const x = W * (i + 0.5) / 9; ellipse(a, x, H / 2, 46, 150, `rgba(255,120,130,${0.03 + (i % 2) * 0.03})`); }
  a.restore();
  // gold double rules following the edges, and gold corner flourishes
  const rule = (inset, w) => { let s1 = '', s2 = ''; for (let i = 0; i <= 60; i++) { const x = 14 + (W - 28) * i / 60; s1 += (i ? 'L' : 'M') + x.toFixed(1) + ',' + (top(x) + inset).toFixed(2); s2 += (i ? 'L' : 'M') + x.toFixed(1) + ',' + (bot(x) - inset).toFixed(2); } both((c) => { strokePath(c, s1, c === f ? '#fff' : GOLD, w); strokePath(c, s2, c === f ? '#fff' : GOLD, w); }); };
  rule(9, 2.2); rule(15, 0.9);
  // line 1: Laredo Church, set in tracked Cinzel between two small rules
  both((c) => { c.font = `700 21px ${FC}`; c.textAlign = 'center'; c.letterSpacing = '4px'; c.fillStyle = c === f ? '#fff' : '#F6DFA0'; c.fillText(TITLE_LINE1.toUpperCase(), cx + 2, 58); c.letterSpacing = '0px'; });
  a.font = `700 21px ${FC}`; a.letterSpacing = '4px'; const lw = a.measureText(TITLE_LINE1.toUpperCase()).width / 2 + 18; a.letterSpacing = '0px';
  both((c) => { const col = c === f ? '#fff' : GOLD; strokePath(c, `M${cx - lw - 46},50H${cx - lw}M${cx + lw},50H${cx + lw + 46}`, col, 1.4); fillPath(c, star4(cx - lw - 52, 50, 6, 1.8), col); fillPath(c, star4(cx + lw + 52, 50, 6, 1.8), col); });
  // line 2: Christmas, big gold with a dark outline, sized to fit
  a.font = `700 80px ${FT}`; const fs = Math.min(80, 80 * 620 / a.measureText('Christmas').width);
  const gold = (c) => linGrad(c, 0, 92, 0, 150, [[0, '#FFF3C4'], [0.45, '#E4B85A'], [0.55, '#B98431'], [1, '#F4D98D']]);
  a.font = `700 ${fs.toFixed(1)}px ${FT}`; a.textAlign = 'center'; a.lineJoin = 'round'; a.lineWidth = 4; a.strokeStyle = '#4A0610'; a.strokeText('Christmas', cx, 150); a.fillStyle = gold(a); a.fillText('Christmas', cx, 150);
  f.font = a.font; f.textAlign = 'center'; f.fillStyle = '#fff'; f.fillText('Christmas', cx, 150);
  // line 3: at Heritage Park
  a.font = `italic 600 34px ${FI}`; a.fillStyle = '#FBECC4'; a.fillText('at Heritage Park', cx, 196);
  f.font = a.font; f.fillText('at Heritage Park', cx, 196);
  // holly at the four corners
  holly(a, 70, 52, 1.1, 1); holly(a, W - 70, 52, 1.1, -1); holly(a, 70, 196, 1.0, 1); holly(a, W - 70, 196, 1.0, -1);
  p.foil = foil;
  return p;
}

export const PIECES = [
  { id: 'sky', fn: sky, wR: 390, h: 380, y0: 360 },
  { id: 'church', fn: church, wR: 210, h: 340, y0: 385 },
  { id: 'treegaz', fn: treegaz, wR: 420, h: 300, y0: 408 },
  { id: 'lights', fn: lights, wR: 430, h: 265, y0: 432 },
  { id: 'booths', fn: booths, wR: 390, h: 185, y0: 462 },
  { id: 'crowd', fn: crowd, wR: 400, h: 148, y0: 500 },
];

// shared helpers for the extra spreads (art/spreads.mjs)
export { snowbank, person, seated, holly, thin, STOCK, GOLD, GOLD_HI, GOLD_SH, SNOW, SNOW_SH, WARM, CRIM, PINE, NAVY };
