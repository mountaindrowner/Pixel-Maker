// Spreads 4–6: bouncy house + petting zoo, playground + tossing games, the Christmas band.
import { Piece, Path2D, rng, lerp, linGrad, fillPath, strokePath, ellipse, rect, rrect, starN, FC, FI, mk, PX, gouache } from './lib.mjs';
import { snowbank, thin, GOLD, SNOW, SNOW_SH, CRIM, PINE } from './pieces.mjs';
import { figure, tent, nightArch, canopyLine, SKIN, HAIR } from './spreads.mjs';

const fence = (p, x0, x1, top, base, col = '#8E5A34') => {
  const a = p.a;
  for (let x = x0; x <= x1; x += 26) { rect(a, x - 2.5, top - 4, 5, base - top + 4, col); fillPath(a, `M${x - 2.5},${top - 4}l2.5,-4l2.5,4z`, col); }
  rect(a, x0, top + 6, x1 - x0, 4, col); rect(a, x0, base - 14, x1 - x0, 4, col);
  strokePath(a, `M${x0},${top + 5}H${x1}`, SNOW, 1.2, 'butt');
};
const hay = (a, x, y, w = 40, h = 22) => { rrect(a, x - w / 2, y - h, w, h, 4, '#D9B45A'); for (let k = 0; k < 6; k++) strokePath(a, `M${x - w / 2 + 3},${y - h + 4 + k * 3}h${w - 6}`, '#B8923E', 0.7); rect(a, x - w / 2 + w * 0.3, y - h, 2, h, '#8E6A2A'); rect(a, x + w * 0.2, y - h, 2, h, '#8E6A2A'); fillPath(a, `M${x - w / 2},${y - h}q${w / 2},-5 ${w},0z`, SNOW); };

/* ---------------- animals ---------------- */
function goat(a, x, y, s = 1, flip = 1, col = '#F1EBDE') {
  a.save(); a.translate(x, y); a.scale(s * flip, s);
  ellipse(a, 0, -26, 22, 13, col); for (const lx of [-14, -6, 8, 15]) rect(a, lx - 2, -16, 4, 16, '#6E5A48');
  fillPath(a, 'M16,-34L26,-50Q34,-52 36,-44L30,-30Z', col); ellipse(a, 32, -46, 8, 6, col);
  strokePath(a, 'M28,-52q-6,-8 -12,-6M32,-52q-2,-9 -8,-10', '#8E7A62', 2); ellipse(a, 35, -47, 1.3, 1.3, '#1A1A1A'); fillPath(a, 'M36,-41l2,6l-4,-2z', '#D9D0BE');
  ellipse(a, -18, -30, 6, 4, '#8E6A4A'); strokePath(a, 'M24,-38q4,4 0,8', 'rgba(0,0,0,.25)', 1);
  a.restore();
}
function sheep(a, x, y, s = 1, flip = 1) {
  a.save(); a.translate(x, y); a.scale(s * flip, s);
  for (const lx of [-12, -4, 6, 13]) rect(a, lx - 2, -14, 4, 14, '#2A2A30');
  for (let i = 0; i < 9; i++) ellipse(a, -18 + (i % 5) * 9, -26 - Math.floor(i / 5) * 8 + (i % 2) * 2, 9, 8, '#F7F4EE');
  ellipse(a, 24, -32, 7, 9, '#2A2A30'); ellipse(a, 20, -38, 5, 2.5, '#2A2A30'); ellipse(a, 26, -33, 1.2, 1.2, '#F7F4EE');
  a.restore();
}
function pony(a, x, y, s = 1, flip = 1) {
  a.save(); a.translate(x, y); a.scale(s * flip, s);
  ellipse(a, 0, -40, 30, 16, '#8E5A34'); for (const lx of [-20, -10, 12, 22]) rect(a, lx - 3, -28, 6, 28, '#7A4A2A');
  fillPath(a, 'M22,-48L34,-74Q42,-80 50,-70L46,-58L34,-44Z', '#8E5A34'); ellipse(a, 47, -66, 9, 7, '#8E5A34');
  fillPath(a, 'M24,-52Q28,-76 40,-80L36,-70Q30,-64 30,-50Z', '#3A2418'); fillPath(a, 'M-30,-44q-10,12 -6,28l4,-2q-2,-12 6,-22z', '#3A2418');
  ellipse(a, 46, -70, 1.4, 1.4, '#1A1A1A'); fillPath(a, 'M38,-78l2,-7l3,6z', '#8E5A34');
  strokePath(a, 'M28,-56q10,-4 18,-14', '#C8202E', 2.2); // halter
  a.restore();
}
function bunny(a, x, y, s = 1) { ellipse(a, x, y - 7 * s, 10 * s, 7 * s, '#E8DFD2'); ellipse(a, x + 8 * s, y - 12 * s, 6 * s, 5 * s, '#E8DFD2'); ellipse(a, x + 7 * s, y - 22 * s, 2 * s, 7 * s, '#E8DFD2'); ellipse(a, x + 11 * s, y - 21 * s, 2 * s, 7 * s, '#E8DFD2'); ellipse(a, x - 10 * s, y - 8 * s, 3 * s, 3 * s, '#FFFFFF'); ellipse(a, x + 10 * s, y - 13 * s, 1 * s, 1 * s, '#1A1A1A'); }

/* ======================================================================
   SPREAD 4 — BOUNCY HOUSE + PETTING ZOO
   ====================================================================== */
export function dBackdrop() {
  const W = 780, H = 360, p = new Piece('d_backdrop', W, H, 401), a = p.a;
  nightArch(p, W, H, 403, (a2, r) => {
    // a red barn and stable roofline behind the pens, string lights
    fillPath(a2, 'M470,300L470,226L530,190L590,226L590,300Z', '#8E1B26'); fillPath(a2, 'M462,228L530,184L598,228L592,232L530,194L468,232Z', SNOW);
    rect(a2, 512, 250, 36, 50, '#5A1018'); strokePath(a2, 'M512,250l36,50M548,250l-36,50', '#F3E9D2', 2);
    fillPath(a2, 'M150,300L150,250L250,226L350,250L350,300Z', '#5A3A2A'); fillPath(a2, 'M144,252L250,222L356,252L350,255L250,230L150,255Z', SNOW);
    for (let x = 0; x < W; x += 36) ellipse(a2, x + r() * 10, 300 + r() * 8, 22, 14, '#141C45');
    canopyLine(p, 8, W - 8, 160, 50, 24, ['#FFE3A0', '#FF4D4D', '#45D27F', '#FFB43C']);
  });
  snowbank(a, W, H, 318, 6, 411, [SNOW_SH, '#9FB0D6']);
  return p;
}
export function dBounce() {
  const W = 840, H = 240, p = new Piece('d_bounce', W, H, 421), a = p.a, base = 226;
  // ---- inflatable castle bouncy house (left) ----
  const x0 = 14, w = 330;
  rrect(a, x0, base - 40, w, 40, 14, '#C8202E'); rect(a, x0 + 8, base - 30, w - 16, 2, 'rgba(255,255,255,.4)');
  rrect(a, x0 + 22, base - 140, w - 44, 104, 10, '#2F6FC9');
  for (let k = 0; k < 3; k++) { const wx = x0 + 52 + k * 82; rrect(a, wx, base - 124, 62, 64, 8, '#1A2A50'); for (let i = 1; i < 6; i++) strokePath(a, `M${wx + i * 10},${base - 122}v60M${wx + 2},${base - 124 + i * 11}h58`, 'rgba(240,240,250,.55)', 0.8); }
  // kids bouncing inside the nets and on the front step
  figure(p, x0 + 100, base - 70, 48, { coat: '#F2C14E', skin: SKIN[1], hat: 'pom', hatCol: '#C8202E', armL: 'up', armR: 'up' });
  figure(p, x0 + 175, base - 84, 50, { coat: '#E84A6A', skin: SKIN[3], longHair: true, hair: HAIR[0], armL: 'up', armR: 'out' });
  figure(p, x0 + 250, base - 66, 46, { coat: '#45A35F', skin: SKIN[0], hat: 'beanie', hatCol: '#2F6FC9', armL: 'out', armR: 'up' });
  for (const tx of [x0 + 8, x0 + w - 44]) {
    rrect(a, tx, base - 176, 36, 150, 12, '#F2C14E'); for (let i = 0; i < 5; i++) strokePath(a, `M${tx + 3},${base - 160 + i * 28}h30`, 'rgba(160,110,20,.5)', 1);
    fillPath(a, `M${tx - 4},${base - 172}L${tx + 18},${base - 214}L${tx + 40},${base - 172}Z`, '#C8202E'); ellipse(a, tx + 18, base - 216, 4, 4, '#F2C14E');
    strokePath(a, `M${tx + 18},${base - 216}v-10`, '#2A2A30', 1.4); fillPath(a, `M${tx + 18},${base - 226}l12,4l-12,4z`, '#45A35F');
  }
  fillPath(a, `M${x0 + 96},${base - 140}Q${x0 + w / 2},${base - 200} ${x0 + w - 96},${base - 140}Z`, '#C8202E');
  a.font = `700 13px ${FC}`; a.textAlign = 'center'; a.fillStyle = '#FFF3E0'; a.fillText('BOUNCE!', x0 + w / 2, base - 148);
  for (let x = x0 + 30; x < x0 + w - 20; x += 22) p.light(x, base - 142, 1.8, ['#FFE3A0', '#FF4D4D', '#45D27F'][Math.round(x / 22) % 3]);
  rrect(a, x0 + w / 2 - 40, base - 24, 80, 12, 4, '#E84A6A');
  // ---- petting zoo (right): fence, hay, goat, sheep, pony, bunny, kids ----
  const zx = 500;
  hay(a, zx + 30, base - 2, 46, 24); hay(a, zx + 300, base - 2, 46, 24);
  fence(p, zx - 10, zx + 330, base - 50, base, '#8E5A34');
  a.font = `700 12px ${FC}`; 
  pony(a, zx + 150, base - 4, 1.15, 1);
  goat(a, zx + 60, base - 2, 1.05, 1, '#F1EBDE'); goat(a, zx + 262, base - 2, 0.95, -1, '#B98A5A');
  sheep(a, zx + 205, base - 2, 1.05, -1);
  figure(p, zx + 112, base - 2, 58, { coat: '#2F6FC9', skin: SKIN[2], hat: 'pom', hatCol: '#F2C14E', armL: 'out', itemL: 'carrot' });
  figure(p, zx + 308, base - 2, 54, { coat: '#C8202E', skin: SKIN[0], longHair: true, hair: HAIR[3], armL: 'out' });
  // sign on two posts above the left end of the fence, clear of the animals
  thin(p, (c) => { rect(c, zx - 2, base - 104, 4, 56, '#8E5A34'); rect(c, zx + 92, base - 104, 4, 56, '#8E5A34'); });
  rrect(a, zx - 10, base - 122, 112, 22, 3, '#F6ECD6'); strokePath(a, `M${zx - 6},${base - 118}h104v14h-104z`, 'rgba(90,58,32,.45)', 0.7);
  a.font = `700 13px ${FC}`; a.textAlign = 'center'; a.fillStyle = '#5A3A20'; a.fillText('Petting Zoo', zx + 46, base - 106);
  fillPath(a, `M${zx - 10},${base - 122}q56,-5 112,0z`, SNOW);
  snowbank(a, W, H, base, 3, 423);
  return p;
}
export function dFront() {
  const W = 800, H = 150, p = new Piece('d_front', W, H, 441), a = p.a, B = 142;
  hay(a, 60, B, 70, 30); hay(a, 740, B, 70, 30);
  bunny(a, 150, B, 1.3); bunny(a, 640, B, 1.2);
  figure(p, 110, B, 72, { coat: '#E8B84A', skin: SKIN[3], hat: 'beanie', hatCol: '#C8202E', armL: 'out' });
  figure(p, 200, B, 128, { coat: '#1F6B45', skin: SKIN[1], hair: HAIR[1], scarf: '#E9E6E0', armR: 'hold', itemR: 'cup' });
  goat(a, 300, B, 1.1, -1, '#F1EBDE');
  figure(p, 350, B, 66, { coat: '#7A4AA0', skin: SKIN[0], hat: 'pom', hatCol: '#E9E6E0', armL: 'out', itemL: 'carrot' });
  figure(p, 420, B, 132, { coat: '#B3202E', skin: SKIN[2], hat: 'cowboy', hatCol: '#C9A06A', armL: 'down' });
  figure(p, 470, B, 70, { coat: '#2F6FC9', skin: SKIN[4], longHair: true, hair: HAIR[4], armR: 'up', itemR: 'balloon', balloonCol: '#F2C14E' });
  sheep(a, 560, B, 1.0, 1);
  figure(p, 610, B, 124, { coat: '#E84A6A', skin: SKIN[3], longHair: true, hair: HAIR[0], armL: 'hold', itemL: 'cup', scarf: '#2F6FC9' });
  figure(p, 690, B, 60, { coat: '#45A35F', skin: SKIN[1], hat: 'santa', armR: 'out' });
  snowbank(a, W, H, B + 1, 2, 443);
  return p;
}

/* ======================================================================
   SPREAD 5 — PLAYGROUND + TOSSING GAMES
   ====================================================================== */
export function pBackdrop() {
  const W = 780, H = 360, p = new Piece('p_backdrop', W, H, 501), a = p.a;
  nightArch(p, W, H, 503, (a2, r) => {
    for (let x = 0; x < W; x += 34) ellipse(a2, x + r() * 10, 292 + r() * 8, 24, 16, '#141C45');
    // a tall Ferris-wheel-shaped light ring in the distance
    for (let k = 0; k < 24; k++) { const an = k / 24 * Math.PI * 2; p.light(600 + Math.cos(an) * 46, 214 + Math.sin(an) * 46, 1.6, ['#FFE3A0', '#FF4D4D', '#5C9DFF'][k % 3]); }
    strokePath(a2, 'M600,214L574,300M600,214L626,300', '#1A2150', 3);
    canopyLine(p, 8, W - 8, 150, 50, 24, ['#FFE3A0', '#FFD27A', '#FF4D4D']);
  });
  snowbank(a, W, H, 318, 6, 511, [SNOW_SH, '#9FB0D6']);
  return p;
}
export function pPlay() {
  const W = 840, H = 240, p = new Piece('p_play', W, H, 521), a = p.a, base = 226;
  // ---- play structure: tower, slide and climbing wall (left) ----
  const tx = 40;
  thin(p, (c) => { for (const x of [tx, tx + 110]) rect(c, x, base - 150, 8, 150, '#2F6FC9'); });
  rect(a, tx, base - 96, 118, 10, '#C8A060');
  fillPath(a, `M${tx - 12},${base - 150}L${tx + 59},${base - 200}L${tx + 130},${base - 150}Z`, '#C8202E'); fillPath(a, `M${tx - 14},${base - 150}L${tx + 59},${base - 204}L${tx + 132},${base - 150}L${tx + 124},${base - 148}L${tx + 59},${base - 194}L${tx - 6},${base - 148}Z`, SNOW);
  rect(a, tx + 8, base - 86, 102, 26, '#F2C14E'); for (let k = 0; k < 6; k++) ellipse(a, tx + 18 + k * 16, base - 73, 4, 4, ['#C8202E', '#2F6FC9', '#45A35F'][k % 3]);
  fillPath(a, `M${tx + 118},${base - 96}C${tx + 170},${base - 90} ${tx + 180},${base - 20} ${tx + 230},${base - 6}L${tx + 230},${base}L${tx + 214},${base}C${tx + 170},${base - 16} ${tx + 158},${base - 76} ${tx + 118},${base - 82}Z`, '#F2C14E');
  strokePath(a, `M${tx + 120},${base - 92}C${tx + 168},${base - 86} ${tx + 178},${base - 20} ${tx + 228},${base - 6}`, '#E39A1A', 2);
  figure(p, tx + 60, base - 96, 52, { coat: '#E84A6A', skin: SKIN[2], hat: 'pom', hatCol: '#E9E6E0', armL: 'up', armR: 'up' });
  figure(p, tx + 196, base - 22, 46, { coat: '#45A35F', skin: SKIN[0], hat: 'beanie', hatCol: '#C8202E', armL: 'up', armR: 'out' });
  // ---- swing set (right of centre) ----
  const sx = 560, sw = 230;
  thin(p, (c) => {
    strokePath(c, `M${sx},${base}L${sx + 24},${base - 160}L${sx + 48},${base}M${sx + sw - 48},${base}L${sx + sw - 24},${base - 160}L${sx + sw},${base}`, '#C8202E', 6);
    rect(c, sx + 20, base - 166, sw - 40, 8, '#C8202E');
    // two swings; the first mid-arc with a happy kid
    strokePath(c, `M${sx + 80},${base - 158}L${sx + 60},${base - 64}M${sx + 110},${base - 158}L${sx + 92},${base - 64}`, '#3A3A44', 1.5);
    strokePath(c, `M${sx + 150},${base - 158}L${sx + 150},${base - 50}M${sx + 180},${base - 158}L${sx + 180},${base - 50}`, '#3A3A44', 1.5);
  });
  rrect(a, sx + 56, base - 66, 40, 6, 2, '#2A2A30'); rrect(a, sx + 146, base - 52, 38, 6, 2, '#2A2A30');
  figure(p, sx + 76, base - 62, 52, { coat: '#F2C14E', skin: SKIN[3], longHair: true, hair: HAIR[0], armL: 'up', armR: 'up' });
  fillPath(a, `M${sx},${base - 160}q${sw / 2},-6 ${sw},0`, 'rgba(0,0,0,0)');
  for (let x = sx + 24; x <= sx + sw - 24; x += 18) p.light(x, base - 150, 1.6, '#FFE3A0');
  snowbank(a, W, H, base, 3, 523);
  return p;
}
export function pGames() {
  const W = 800, H = 160, p = new Piece('p_games', W, H, 541), a = p.a, B = 152;
  // ring toss: a pyramid of green bottles, rings flying (left)
  rect(a, 20, B - 46, 160, 46, '#C8202E'); for (let x = 20; x < 180; x += 20) rect(a, x, B - 46, 10, 46, '#F6EFE2');
  rect(a, 16, B - 50, 168, 6, '#8E5A34');
  a.font = `700 11px ${FC}`; a.textAlign = 'center';
  for (const [bx, by] of [[60, 0], [80, 0], [100, 0], [120, 0], [140, 0], [70, 1], [90, 1], [110, 1], [130, 1], [80, 2], [100, 2], [120, 2]]) { const y = B - 50 - by * 20; rrect(a, bx - 5, y - 18, 10, 18, 3, '#2E8B4E'); rect(a, bx - 2, y - 26, 4, 9, '#2E8B4E'); ellipse(a, bx - 2, y - 12, 1.4, 4, 'rgba(255,255,255,.4)'); }
  rrect(a, 54, B - 142, 92, 18, 3, '#F6ECD6'); a.fillStyle = '#6A1520'; a.fillText('Ring Toss', 100, B - 129);
  for (const [rx, ry, col] of [[150, B - 118, '#F2C14E'], [176, B - 104, '#E84A6A']]) strokePath(a, `M${rx + 7},${ry}a7,3.5 0 1,0 0.1,0`, col, 2.2);
  figure(p, 210, B, 72, { coat: '#2F6FC9', skin: SKIN[1], hat: 'pom', hatCol: '#F2C14E', armL: 'up', itemL: 'ring', ringCol: '#45A35F' });
  // a prize wall of plush teddies and stars (centre)
  rect(a, 290, B - 96, 220, 96, '#5A3A2A'); for (let k = 0; k < 6; k++) { const x = 312 + k * 36; ellipse(a, x, B - 70, 11, 12, ['#C98A5A', '#F4A6B8', '#F1EBDE'][k % 3]); ellipse(a, x - 8, B - 80, 4.5, 4.5, ['#C98A5A', '#F4A6B8', '#F1EBDE'][k % 3]); ellipse(a, x + 8, B - 80, 4.5, 4.5, ['#C98A5A', '#F4A6B8', '#F1EBDE'][k % 3]); ellipse(a, x - 3, B - 72, 1.2, 1.2, '#1A1A1A'); ellipse(a, x + 3, B - 72, 1.2, 1.2, '#1A1A1A'); }
  for (let k = 0; k < 5; k++) fillPath(a, starN(320 + k * 42, B - 32, 10, 4.5), ['#F2C14E', '#E84A6A', '#45A35F', '#5C9DFF', '#F2C14E'][k]);
  rect(a, 286, B - 100, 228, 6, '#8E5A34'); for (let x = 296; x < 510; x += 16) p.light(x, B - 104, 1.5, '#FFE3A0');
  rrect(a, 360, B - 124, 80, 18, 3, '#F6ECD6'); a.fillStyle = '#6A1520'; a.fillText('Prizes', 400, B - 111);
  // bean bag toss boards (right) and a kid mid-throw
  for (const bx of [580, 690]) { fillPath(a, `M${bx},${B}L${bx + 14},${B - 60}H${bx + 74}L${bx + 88},${B}Z`, '#E9E6E0'); fillPath(a, `M${bx + 10},${B - 6}L${bx + 20},${B - 52}H${bx + 68}L${bx + 78},${B - 6}Z`, bx === 580 ? '#C8202E' : '#2F6FC9'); ellipse(a, bx + 44, B - 40, 10, 6, '#2A2A30'); }
  rrect(a, 590, B - 12, 10, 8, 2, '#F2C14E'); rrect(a, 720, B - 30, 10, 8, 2, '#45A35F'); rrect(a, 650, B - 118, 9, 8, 2, '#C8202E');
  a.fillStyle = '#6A1520'; rrect(a, 610, B - 90, 120, 18, 3, '#F6ECD6'); a.fillStyle = '#6A1520'; a.fillText('Bean Bag Toss', 670, B - 77);
  figure(p, 548, B, 76, { coat: '#E84A6A', skin: SKIN[3], longHair: true, hair: HAIR[1], armR: 'up', itemR: 'beanbag', bagCol: '#F2C14E' });
  figure(p, 772, B, 128, { coat: '#1F6B45', skin: SKIN[0], hat: 'beanie', hatCol: '#E9E6E0', armL: 'up', scarf: '#C8202E' });
  snowbank(a, W, H, B + 1, 2, 543);
  return p;
}

/* ======================================================================
   SPREAD 6 — THE CHRISTMAS BAND
   ====================================================================== */
const note = (p, x, y, s, col = '#FFE3A0') => { const a = p.a; ellipse(a, x, y, 4.5 * s, 3.4 * s, col, -0.4); rect(a, x + 3.4 * s, y - 16 * s, 1.6 * s, 16 * s, col); fillPath(a, `M${x + 3.4 * s},${y - 16 * s}q${8 * s},${3 * s} ${6 * s},${10 * s}q${-1 * s},${-5 * s} ${-6 * s},${-6 * s}z`, col); p.glowShape(new Path2D(`M${x - 5 * s},${y - 4 * s}h${10 * s}v${8 * s}h${-10 * s}z`), col, 0.6); };
export function bBackdrop() {
  const W = 780, H = 360, p = new Piece('b_backdrop', W, H, 601), a = p.a;
  nightArch(p, W, H, 603, (a2, r) => {
    // stage shell: red velvet curtains swagged at the top and sides, a gold proscenium
    fillPath(a2, 'M60,330L60,150Q390,96 720,150L720,330Z', '#2A0A10');
    for (let k = 0; k < 9; k++) { const x0 = 60 + k * 73.3; fillPath(a2, `M${x0},${150 - Math.sin(k / 8 * Math.PI) * 26}Q${x0 + 36},${190 - Math.sin(k / 8 * Math.PI) * 26} ${x0 + 73},${150 - Math.sin((k + 1) / 8 * Math.PI) * 26}L${x0 + 73},${140}L${x0},${140}Z`, '#9A1828'); }
    for (const sx of [60, 720]) { const d = sx < 100 ? 1 : -1; fillPath(a2, `M${sx},140L${sx},330L${sx + d * 70},330Q${sx + d * 40},240 ${sx + d * 56},150Z`, '#B61F30'); for (let k = 1; k < 5; k++) strokePath(a2, `M${sx + d * k * 13},150Q${sx + d * (k * 9)},240 ${sx + d * k * 13},330`, 'rgba(60,0,10,.35)', 1.6); }
    strokePath(a2, 'M56,330L56,146Q390,90 724,146L724,330', GOLD, 4);
    for (let k = 0; k < 9; k++) note(p, 140 + k * 64 + r() * 20, 200 + r() * 60, 0.8 + r() * 0.5, ['#FFE3A0', '#FFF3C4', '#E8C574'][k % 3]);
    canopyLine(p, 64, 716, 158, 20, 18, ['#FFE3A0', '#FF4D4D', '#45D27F']);
  });
  snowbank(a, W, H, 322, 5, 611, [SNOW_SH, '#9FB0D6']);
  return p;
}
export function bBand() {
  const W = 840, H = 245, p = new Piece('b_band', W, H, 621), a = p.a, stage = 196, base = 232;
  // stage platform with a garland skirt
  rect(a, 20, stage, 800, base - stage, '#5A3A2A'); rect(a, 16, stage - 6, 808, 8, '#8E5A34');
  const sk = `M20,${stage + 4}` + Array.from({ length: 10 }, (_, k) => `Q${20 + k * 80 + 40},${stage + 22} ${20 + (k + 1) * 80},${stage + 4}`).join('');
  strokePath(a, sk, PINE[1], 6); strokePath(a, sk, '#2B8758', 2.4); for (let k = 0; k <= 10; k++) fillPath(a, `M${20 + k * 80},${stage + 4}l-6,-4v8zM${20 + k * 80},${stage + 4}l6,-4v8z`, CRIM[0]);
  for (let x = 30; x < 820; x += 18) p.light(x, stage + 13 + Math.sin((x - 20) / 80 * Math.PI) ** 2 * 6, 1.6, '#FFE3A0');
  // musicians (left → right): trumpet, sax, guitar, carolers, keyboard, drums
  const player = (x, h, o) => figure(p, x, stage, h, o);
  player(70, 116, { coat: '#B3202E', skin: SKIN[2], hat: 'santa', armL: 'hold', armR: 'hold' });
  fillPath(a, 'M70,108h28l10,-6v16l-10,-6h-28z', GOLD); // trumpet
  player(140, 120, { coat: '#1F6B45', skin: SKIN[0], hat: 'beanie', hatCol: '#E9E6E0', armL: 'hold', armR: 'hold', scarf: '#B3202E' });
  strokePath(a, 'M142,96q-4,28 4,46q8,8 16,-2', GOLD, 5); ellipse(a, 160, 140, 6, 4, GOLD); // sax
  player(214, 124, { coat: '#2A3A5F', skin: SKIN[3], hat: 'cowboy', hatCol: '#C9A06A', armL: 'hold', armR: 'out' });
  fillPath(a, 'M196,150q-4,-16 10,-20q8,-4 14,2q14,-2 16,10q2,14 -14,18q-20,6 -26,-10z', '#C9853E'); ellipse(a, 214, 146, 4.5, 4.5, '#3A2418'); fillPath(a, 'M226,138l38,-26l3,4l-37,26z', '#6B4423'); fillPath(a, 'M262,110l8,-4l2,6l-6,3z', '#3A2418'); // guitar
  // carolers with songbooks and a microphone stand
  for (const [x, o] of [[300, { coat: '#B3202E', skin: SKIN[1], hat: 'santa' }], [348, { coat: '#E9E6E0', skin: SKIN[4], longHair: true, hair: HAIR[3], scarf: '#B3202E' }], [396, { coat: '#1F6B45', skin: SKIN[2], hat: 'pom', hatCol: '#E9E6E0' }], [444, { coat: '#7A4AA0', skin: SKIN[0], longHair: true, hair: HAIR[0], scarf: '#F2C14E' }]]) player(x, 112, { ...o, armL: 'hold', itemL: 'songbook' });
  thin(p, (c) => { rect(c, 372, stage - 82, 2, 82, '#3A3A44'); ellipse(c, 373, stage - 86, 3.5, 5, '#3A3A44'); });
  // keyboard
  player(540, 118, { coat: '#E8B84A', skin: SKIN[3], hat: 'beanie', hatCol: '#C8202E', armL: 'hold', armR: 'hold' });
  rect(a, 510, stage - 62, 64, 10, '#1A1A1E'); for (let k = 0; k < 9; k++) rect(a, 512 + k * 7, stage - 60, 5, 6, '#F4F1EA'); thin(p, (c) => strokePath(c, `M516,${stage - 52}L528,${stage}M568,${stage - 52}L556,${stage}`, '#3A3A44', 2));
  // drum kit with a wreath on the bass drum
  player(680, 108, { coat: '#2F6FC9', skin: SKIN[1], hat: 'santa', armL: 'up', armR: 'up' });
  ellipse(a, 680, stage - 30, 30, 30, '#F4F1EA'); ellipse(a, 680, stage - 30, 26, 26, '#B3202E');
  for (let i = 0; i < 12; i++) { const an = i / 12 * Math.PI * 2; ellipse(a, 680 + Math.cos(an) * 13, stage - 30 + Math.sin(an) * 13, 3.5, 3.5, i % 2 ? PINE[0] : '#2B8758'); }
  ellipse(a, 636, stage - 50, 16, 5, '#C9CED8'); rect(a, 626, stage - 50, 20, 18, '#B3202E'); ellipse(a, 724, stage - 44, 15, 5, '#C9CED8'); rect(a, 715, stage - 44, 18, 20, '#B3202E');
  ellipse(a, 616, stage - 80, 18, 3, GOLD); ellipse(a, 748, stage - 86, 18, 3, GOLD);
  thin(p, (c) => { strokePath(c, `M616,${stage - 80}V${stage}M748,${stage - 86}V${stage}`, '#8E93A3', 1.6); });
  // music notes rising from the band
  [[96, 70], [180, 52], [250, 80], [330, 40], [420, 60], [500, 46], [600, 66], [700, 40], [780, 74]].forEach(([x, y], i) => note(p, x, y, 1 + (i % 3) * 0.15, ['#FFE3A0', '#FFF3C4', '#E8C574'][i % 3]));
  // little trees at the stage corners
  for (const cx of [790, 40]) { for (let k = 0; k < 3; k++) fillPath(a, `M${cx},${stage - 70 + k * 18}l${16 + k * 5},${26}h${-(32 + k * 10)}z`, PINE[k % 2]); p.light(cx, stage - 72, 2.6, '#FFD866', { shape: starN(cx, stage - 72, 6, 2.6), twinkle: false }); }
  snowbank(a, W, H, base, 2.5, 623);
  return p;
}
export function bCrowd() {
  const W = 800, H = 150, p = new Piece('b_crowd', W, H, 641), a = p.a, B = 142;
  const ppl = [
    [40, 126, { coat: '#B3202E', skin: SKIN[0], hat: 'beanie', hatCol: '#E9E6E0', armL: 'up', armR: 'up', scarf: '#1F6B45' }],
    [96, 70, { coat: '#F2C14E', skin: SKIN[3], hat: 'pom', hatCol: '#C8202E', armL: 'up', armR: 'out' }],
    [150, 130, { coat: '#2A3A5F', skin: SKIN[2], hat: 'cowboy', hatCol: '#C9A06A', armR: 'hold', itemR: 'candle' }],
    [204, 122, { coat: '#E84A6A', skin: SKIN[1], longHair: true, hair: HAIR[1], armL: 'hold', itemL: 'candle' }],
    [262, 64, { coat: '#45A35F', skin: SKIN[0], hat: 'santa', armL: 'up', armR: 'up' }],
    [318, 128, { coat: '#1F6B45', skin: SKIN[4], hat: 'beanie', hatCol: '#C8202E', armL: 'out', armR: 'up' }],
    [372, 120, { coat: '#E9E6E0', skin: SKIN[3], longHair: true, hair: HAIR[0], armR: 'hold', itemR: 'candle', scarf: '#B3202E' }],
    [430, 132, { coat: '#3F6FA8', skin: SKIN[2], armL: 'up', armR: 'up', scarf: '#F2C14E' }],
    [482, 72, { coat: '#7A4AA0', skin: SKIN[1], hat: 'pom', hatCol: '#E9E6E0', armL: 'up', itemL: 'balloon', balloonCol: '#C8202E' }],
    [536, 124, { coat: '#B3202E', skin: SKIN[0], hat: 'santa', armL: 'hold', itemL: 'candle' }],
    [592, 118, { coat: '#C86A2A', skin: SKIN[2], longHair: true, hair: HAIR[4], armR: 'up', armL: 'out' }],
    [646, 130, { coat: '#2A2A30', skin: SKIN[3], hat: 'beanie', hatCol: '#F2C14E', armR: 'hold', itemR: 'candle' }],
    [700, 66, { coat: '#E84A6A', skin: SKIN[4], hat: 'pom', hatCol: '#45A35F', armL: 'up', armR: 'up' }],
    [756, 124, { coat: '#45A35F', skin: SKIN[1], hair: HAIR[3], longHair: true, armL: 'hold', itemL: 'cup', scarf: '#E9E6E0' }],
  ];
  for (const [x, h, o] of ppl) figure(p, x, B, h, o);
  snowbank(a, W, H, B + 1, 2, 643);
  return p;
}

/* ---------------- grounds for spreads 4–6 ---------------- */
function lawn(seed, tint, extra) {
  const W = 1000, H = 640, c = mk(W * PX, H * PX), x = c.getContext('2d'); x.scale(PX, PX); const r = rng(seed);
  rect(x, 0, 0, W, H, '#F3E9D2');
  const g = new Path2D(); g.roundRect(14, 14, W - 28, H - 28, 4);
  x.fillStyle = linGrad(x, 0, 14, 0, H, [[0, '#7486BD'], [0.5, '#B6C4E4'], [1, '#EEF2FA']]); x.fill(g);
  x.save(); x.clip(g);
  for (let i = 0; i < 300; i++) ellipse(x, r() * W, 260 + r() * 380, 6 + r() * 20, 2 + r() * 4, `rgba(${tint},${(0.25 + r() * 0.35).toFixed(2)})`);
  for (let i = 0; i < 200; i++) ellipse(x, r() * W, 280 + r() * 360, 10 + r() * 34, 3 + r() * 6, `rgba(240,244,252,${(0.4 + r() * 0.4).toFixed(2)})`);
  extra?.(x, r);
  x.restore();
  x.beginPath(); x.roundRect(26, 26, W - 52, H - 52, 3); x.strokeStyle = 'rgba(201,163,90,.6)'; x.lineWidth = 1.5; x.stroke();
  gouache(c, seed, 0.7); return c;
}
export const groundZoo = () => lawn(61, '70,120,70', (x, r) => { for (let i = 0; i < 90; i++) ellipse(x, r() * 1000, 320 + r() * 300, 4 + r() * 6, 1.5, 'rgba(217,180,90,.7)'); });
export const groundPlay = () => lawn(62, '90,110,150', (x) => { x.fillStyle = 'rgba(200,90,70,.35)'; x.beginPath(); x.roundRect(60, 360, 380, 240, 30); x.fill(); x.beginPath(); x.roundRect(560, 360, 380, 240, 30); x.fill(); });
export const groundBand = () => lawn(63, '120,90,140', (x, r) => { for (let i = 0; i < 40; i++) { const xx = 40 + r() * 920, yy = 330 + r() * 280; x.fillStyle = 'rgba(232,197,116,.5)'; x.beginPath(); x.ellipse(xx, yy, 3, 2.2, -0.4, 0, 7); x.fill(); x.fillRect(xx + 2.2, yy - 9, 1, 9); } });

export const SPREAD_PIECES_2 = [
  { id: 'd_backdrop', spread: 4, fn: dBackdrop, wR: 390, h: 360, y0: 360 },
  { id: 'd_bounce', spread: 4, fn: dBounce, wR: 420, h: 240, y0: 425 },
  { id: 'd_front', spread: 4, fn: dFront, wR: 400, h: 150, y0: 495 },
  { id: 'p_backdrop', spread: 5, fn: pBackdrop, wR: 390, h: 360, y0: 360 },
  { id: 'p_play', spread: 5, fn: pPlay, wR: 420, h: 240, y0: 425 },
  { id: 'p_games', spread: 5, fn: pGames, wR: 400, h: 160, y0: 492 },
  { id: 'b_backdrop', spread: 6, fn: bBackdrop, wR: 390, h: 360, y0: 360 },
  { id: 'b_band', spread: 6, fn: bBand, wR: 420, h: 245, y0: 425 },
  { id: 'b_crowd', spread: 6, fn: bCrowd, wR: 400, h: 150, y0: 498 },
];
void FI; void lerp; void tent;
