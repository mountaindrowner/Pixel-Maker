// Generate the seven pop-up pieces: albedo (die-cut), emissive, twinkle-id map, outline JSON.
// Usage: node scripts/gen-pieces.mjs [id ...]
import fs from 'fs';
import { PIECES as P1, titleScroll } from '../art/pieces.mjs';
import { SPREAD_PIECES } from '../art/spreads.mjs';
import { SPREAD_PIECES_2 } from '../art/spreads2.mjs';
const PIECES = [...P1, ...SPREAD_PIECES, ...SPREAD_PIECES_2];
import { gouache, dieCut, savePNG, mk, PX, ensureDir } from '../art/lib.mjs';
import { traceHalves } from '../art/trace.mjs';

const OUT = 'art/masters';
ensureDir(OUT);
const only = process.argv.slice(2);
for (const def of PIECES) {
  if (only.length && !only.includes(def.id)) continue;
  const t0 = Date.now();
  const p = def.fn();
  gouache(p.A, def.id.length * 7 + 3);
  const albedo = dieCut(p, { margin: 4, thinMargin: 1.1 });
  savePNG(albedo, `${OUT}/piece_${def.id}.png`);
  if (p.hasEmissive) savePNG(p.E, `${OUT}/piece_${def.id}_emissive.png`);
  // twinkle ids at 1 px/u (nearest)
  const tw = mk(p.wu, p.hu), tx = tw.getContext('2d'); tx.imageSmoothingEnabled = false; tx.drawImage(p.T, 0, 0, p.wu, p.hu);
  if (p.hasEmissive) savePNG(tw, `${OUT}/piece_${def.id}_twinkle.png`);
  const halves = traceHalves(p.cutAlpha, p.W, p.H, PX, def.wR, def.h);
  fs.writeFileSync(`${OUT}/piece_${def.id}_outline.json`, JSON.stringify({ wR: def.wR, h: def.h, ...halves }));
  const nv = (s) => halves[s].reduce((n, l) => n + l.pts.length / 2, 0);
  console.log(`${def.id}: ${p.W}x${p.H}  loops L${halves.L.length}/R${halves.R.length} verts ${nv('L')}/${nv('R')}  ${Date.now() - t0} ms`);
}

// the title scroll (not a V-fold: one flat card that rises and unrolls above the scene)
if (!only.length || only.includes('title')) {
  const p = titleScroll();
  gouache(p.A, 17, 0.7);
  const albedo = dieCut(p, { margin: 2, thinMargin: 1 });
  savePNG(albedo, `${OUT}/title_scroll.png`);
  savePNG(p.foil, `${OUT}/title_scroll_foil.png`);
  const halves = traceHalves(p.cutAlpha, p.W, p.H, PX, 430, 240);
  fs.writeFileSync(`${OUT}/title_scroll_outline.json`, JSON.stringify({ wR: 430, h: 240, ...halves }));
  console.log('title scroll done');
}
