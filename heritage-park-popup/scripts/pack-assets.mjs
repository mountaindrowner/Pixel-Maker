// Convert PNG masters (art/masters) into web textures in public/assets (+ half-res set for phones)
// and write public/assets/manifest.json (spec §5.9, with runtime file names).
import sharp from 'sharp';
import fs from 'fs';
import path from 'path';
import { PIECES as P1 } from '../art/pieces.mjs';
import { SPREAD_PIECES } from '../art/spreads.mjs';
import { SPREAD_PIECES_2 } from '../art/spreads2.mjs';
const PIECES = [...P1.map((p) => ({ ...p, spread: 1 })), ...SPREAD_PIECES, ...SPREAD_PIECES_2];

const M = 'art/masters', O = 'public/assets';
fs.mkdirSync(`${O}/half`, { recursive: true });
let total = 0, totalHalf = 0;
async function conv(src, dst, { q = 90, alpha = false, scale = 1, lossless = false, fmt = 'webp' } = {}) {
  const inp = `${M}/${src}`;
  const meta = await sharp(inp).metadata();
  for (const [dir, s] of [['', scale], ['half/', scale * 0.5]]) {
    let im = sharp(inp);
    if (s !== 1) im = im.resize(Math.round(meta.width * s), Math.round(meta.height * s), { kernel: 'lanczos3' });
    if (!alpha) im = im.removeAlpha();
    if (fmt === 'webp') im = im.webp({ quality: q, alphaQuality: 100, lossless, effort: 5, smartSubsample: true });
    else if (fmt === 'jpg') im = im.jpeg({ quality: q, mozjpeg: true });
    else im = im.png({ compressionLevel: 9 });
    const out = `${O}/${dir}${dst}`;
    await im.toFile(out);
    const sz = fs.statSync(out).size; if (dir) totalHalf += sz; else total += sz;
  }
  return dst;
}
const man = { unitsPerPx: 0.25, pieces: [], materials: {}, fx: {}, audio: { music: 'music.wav', sfx: 'sfx/' } };
for (const p of PIECES) {
  const e = { id: p.id, spread: p.spread, wR: p.wR, h: p.h, y0: p.y0 };
  e.albedo = await conv(`piece_${p.id}.png`, `piece_${p.id}.webp`, { q: 92, alpha: true });
  if (fs.existsSync(`${M}/piece_${p.id}_emissive.png`)) {
    e.emissive = await conv(`piece_${p.id}_emissive.png`, `piece_${p.id}_emissive.webp`, { q: 88, scale: 0.5 });
    e.twinkle = await conv(`piece_${p.id}_twinkle.png`, `piece_${p.id}_twinkle.png`, { fmt: 'png' });
  } else e.emissive = null;
  const ol = JSON.parse(fs.readFileSync(`${M}/piece_${p.id}_outline.json`, 'utf8'));
  fs.writeFileSync(`${O}/piece_${p.id}_outline.json`, JSON.stringify(ol)); e.outline = `piece_${p.id}_outline.json`;
  total += fs.statSync(`${O}/piece_${p.id}_outline.json`).size;
  man.pieces.push(e);
}
man.title = { albedo: await conv('title_scroll.png', 'title_scroll.webp', { q: 92, alpha: true }), foil: await conv('title_scroll_foil.png', 'title_scroll_foil.webp', { q: 90 }), outline: 'title_scroll_outline.json', wR: 430, h: 240 };
fs.writeFileSync(`${O}/title_scroll_outline.json`, fs.readFileSync(`${M}/title_scroll_outline.json`));
man.cardBack = await conv('card_back.png', 'card_back.webp', { q: 88 });
man.pages = await conv('page_spread.png', 'page_spread.webp', { q: 90 });
man.spreadPages = [man.pages, await conv('page_spread_2.png', 'page_spread_2.webp', { q: 90 }), await conv('page_spread_3.png', 'page_spread_3.webp', { q: 90 })];
for (const n of [4, 5, 6]) man.spreadPages.push(await conv(`page_spread_${n}.png`, `page_spread_${n}.webp`, { q: 90 }));
man.cover = {
  albedo: await conv('cover_albedo.png', 'cover_albedo.webp', { q: 90 }),
  foil: await conv('cover_foil_mask.png', 'cover_foil_mask.webp', { q: 92 }),
  normal: await conv('cover_normal.png', 'cover_normal.webp', { q: 92 }),
  roughness: await conv('cover_roughness.png', 'cover_roughness.webp', { q: 88 }),
  height: 'cover_height.png (master only)',
};
man.materials = {
  paper: [await conv('paper_normal.png', 'paper_normal.webp', { q: 90 }), await conv('paper_roughness.png', 'paper_roughness.webp', { q: 85 }), await conv('paper_detail.png', 'paper_detail.webp', { q: 88 })],
  wood: [await conv('wood_albedo.png', 'wood_albedo.webp', { q: 86 }), await conv('wood_normal.png', 'wood_normal.webp', { q: 88 }), await conv('wood_roughness.png', 'wood_roughness.webp', { q: 82 })],
  linen: [await conv('linen_albedo.png', 'linen_albedo.webp', { q: 88 }), await conv('linen_normal.png', 'linen_normal.webp', { q: 90 })],
  wax: [await conv('wax_albedo.png', 'wax_albedo.webp', { q: 88 }), await conv('wax_normal.png', 'wax_normal.webp', { q: 90 })],
  pageEdge: await conv('pageedge_albedo.png', 'pageedge_albedo.png', { fmt: 'png' }),
};
man.fx = {
  flame: await conv('flame_flipbook.png', 'flame_flipbook.webp', { q: 90 }),
  glow: await conv('glow_soft.png', 'glow_soft.png', { fmt: 'png', alpha: true }),
  sparkle: await conv('sparkle_star.png', 'sparkle_star.png', { fmt: 'png', alpha: true }),
  bokeh: await conv('bokeh_plate.png', 'bokeh_plate.jpg', { q: 84, fmt: 'jpg' }),
};
fs.writeFileSync(`${O}/manifest.json`, JSON.stringify(man, null, 2));
console.log(`packed: full ${(total / 1e6).toFixed(1)} MB, half ${(totalHalf / 1e6).toFixed(1)} MB`);
void path;
