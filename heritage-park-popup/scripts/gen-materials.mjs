// Generate pages, cover maps, tileable PBR materials and FX sprites as PNG masters.
// Usage: node scripts/gen-materials.mjs [group ...]   groups: book cover paper wood linen misc fx
import { savePNG } from '../art/lib.mjs';
import { pageSpread, cardBack, coverMaps } from '../art/book.mjs';
import { paper, wood, linen, pageEdge, wax } from '../art/materials.mjs';
import { flameFlipbook, glowSoft, sparkleStar, bokehPlate } from '../art/fx.mjs';
import fs from 'fs';
import { groundMarket, groundTrucks } from '../art/spreads.mjs';
import { groundZoo, groundPlay, groundBand } from '../art/spreads2.mjs';

const OUT = 'art/masters', only = process.argv.slice(2);
const want = (g) => !only.length || only.includes(g);
const time = async (name, fn) => { const t = Date.now(); await fn(); console.log(`${name}: ${Date.now() - t} ms`); };
if (want('book')) await time('pages', () => { savePNG(pageSpread(), `${OUT}/page_spread.png`); savePNG(cardBack(), `${OUT}/card_back.png`); });
if (want('book') || want('grounds')) await time('grounds', () => { savePNG(groundMarket(), `${OUT}/page_spread_2.png`); savePNG(groundTrucks(), `${OUT}/page_spread_3.png`); savePNG(groundZoo(), `${OUT}/page_spread_4.png`); savePNG(groundPlay(), `${OUT}/page_spread_5.png`); savePNG(groundBand(), `${OUT}/page_spread_6.png`); });
if (want('cover')) await time('cover', () => { const c = coverMaps(); savePNG(c.albedo, `${OUT}/cover_albedo.png`); savePNG(c.foil, `${OUT}/cover_foil_mask.png`); savePNG(c.height, `${OUT}/cover_height.png`); savePNG(c.normal, `${OUT}/cover_normal.png`); savePNG(c.rough, `${OUT}/cover_roughness.png`); });
if (want('paper')) await time('paper', () => { const p = paper(); savePNG(p.normal, `${OUT}/paper_normal.png`); savePNG(p.rough, `${OUT}/paper_roughness.png`); savePNG(p.detail, `${OUT}/paper_detail.png`); });
if (want('wood')) await time('wood', () => { const w = wood(); savePNG(w.albedo, `${OUT}/wood_albedo.png`); savePNG(w.normal, `${OUT}/wood_normal.png`); savePNG(w.rough, `${OUT}/wood_roughness.png`); });
if (want('linen')) await time('linen', () => { const l = linen(); savePNG(l.albedo, `${OUT}/linen_albedo.png`); savePNG(l.normal, `${OUT}/linen_normal.png`); });
if (want('misc')) await time('misc', () => { savePNG(pageEdge(), `${OUT}/pageedge_albedo.png`); const w = wax(); savePNG(w.albedo, `${OUT}/wax_albedo.png`); savePNG(w.normal, `${OUT}/wax_normal.png`); });
if (want('fx')) await time('fx', () => { savePNG(flameFlipbook(), `${OUT}/flame_flipbook.png`); savePNG(glowSoft(), `${OUT}/glow_soft.png`); savePNG(sparkleStar(), `${OUT}/sparkle_star.png`); savePNG(bokehPlate(), `${OUT}/bokeh_plate.png`); });
void fs;
