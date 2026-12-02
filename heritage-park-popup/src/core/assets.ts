// Manifest loading, validation (aspect ratios §5.9) and texture loading with real progress.
import * as THREE from 'three';

export interface PieceEntry { id: string; spread?: number; albedo: string; emissive: string | null; twinkle?: string; outline: string; wR: number; h: number; y0: number }
export interface Manifest {
  unitsPerPx: number; pieces: PieceEntry[]; cardBack: string; pages: string;
  cover: { albedo: string; foil: string; normal: string; roughness: string };
  materials: { paper: string[]; wood: string[]; linen: string[]; wax: string[]; pageEdge: string };
  fx: { flame: string; glow: string; sparkle: string; bokeh: string };
  audio: { music: string; sfx: string };
}
export interface Loop { pts: number[]; parent: number; hole: boolean }
export interface Outline { wR: number; h: number; L: Loop[]; R: Loop[] }

export type Tier = '' | 'web/' | 'half/';
interface Job { file: string; srgb: boolean; tiered: boolean; spread: number }

/**
 * Textures exist from the start as placeholders and are filled in as images arrive, so materials can be
 * built before the later spreads have downloaded. Images decode off the main thread (createImageBitmap).
 * `loadCore()` fetches what the first spread needs; `loadRest()` streams spreads 2+ in the background.
 */
export class AssetLoader {
  base: string; tier: Tier; manifest!: Manifest;
  private total = 0; private done = 0; onProgress: (p: number) => void = () => {};
  textures = new Map<string, THREE.Texture>();
  outlines = new Map<string, Outline>();
  /** textures belonging to each spread (piece art + page print) — for streaming and freeing GPU memory */
  spreadTextures = new Map<number, Set<THREE.Texture>>();
  loaded = new Set<string>();
  private jobs: Job[] = [];
  private bitmaps = typeof createImageBitmap === 'function' && !/^((?!chrome|android).)*safari/i.test(navigator.userAgent);
  constructor(base = 'assets/', tier: Tier = 'web/') { this.base = base; this.tier = tier; }

  async loadManifest() {
    const r = await fetch(this.base + 'manifest.json');
    if (!r.ok) throw new Error(`Could not load the asset manifest (${r.status}).`);
    this.manifest = await r.json();
    this.plan();
    return this.manifest;
  }
  private url(file: string, tiered: boolean) { return this.base + (tiered ? this.tier : '') + file; }
  private placeholder(j: Job) {
    if (this.textures.has(j.file)) return;
    const c = document.createElement('canvas'); c.width = c.height = 1;
    const x = c.getContext('2d')!; x.fillStyle = '#f1ebde'; x.fillRect(0, 0, 1, 1);
    const t = new THREE.Texture(c);
    t.colorSpace = j.srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    this.textures.set(j.file, t);
    if (j.spread > 0) { if (!this.spreadTextures.has(j.spread)) this.spreadTextures.set(j.spread, new Set()); this.spreadTextures.get(j.spread)!.add(t); }
  }
  private plan() {
    const m = this.manifest, add = (file: string | null | undefined, srgb = false, spread = 0, tiered = true) => { if (file) this.jobs.push({ file, srgb, tiered, spread }); };
    const sp: string[] = (m as any).spreadPages ?? [m.pages];
    // core first, in the order they are seen
    add(m.cover.albedo, true); add(m.cover.foil); add(m.cover.normal); add(m.cover.roughness);
    m.materials.paper.forEach((f) => add(f, f.includes('detail')));
    add(m.materials.wood[0], true); add(m.materials.wood[1]); add(m.materials.wood[2]);
    add(m.materials.linen[0], true); add(m.materials.linen[1]); add(m.materials.wax[0], true); add(m.materials.wax[1]);
    add(m.materials.pageEdge, true, 0, false); add(m.cardBack, true);
    add(m.fx.flame, true); add(m.fx.glow); add(m.fx.sparkle); add(m.fx.bokeh, true);
    const ti = (m as any).title; if (ti) { add(ti.albedo, true); add(ti.foil); }
    const spreads = [...new Set(m.pieces.map((p) => p.spread ?? 1))].sort((a, b) => a - b);
    for (const s of spreads) {
      add(sp[s - 1] ?? m.pages, true, s);
      for (const p of m.pieces) if ((p.spread ?? 1) === s) { add(p.albedo, true, s); add(p.emissive, true, s); add(p.twinkle, false, s, false); }
    }
    this.jobs.forEach((j) => this.placeholder(j));
  }
  private async fetchImage(j: Job) {
    const url = this.url(j.file, j.tiered), t = this.textures.get(j.file)!;
    if (this.bitmaps) {
      const r = await fetch(url); if (!r.ok) throw new Error(`Missing asset: ${j.file}`);
      const bmp = await createImageBitmap(await r.blob(), { imageOrientation: 'flipY', premultiplyAlpha: 'none', colorSpaceConversion: 'none' });
      t.image = bmp; t.flipY = false;
    } else {
      const r = await fetch(url); if (!r.ok) throw new Error(`Missing asset: ${j.file}`);
      const img = new Image(); img.decoding = 'async'; img.src = URL.createObjectURL(await r.blob());
      await img.decode().catch(() => { throw new Error(`Missing asset: ${j.file}`); });
      t.image = img; t.flipY = true;
    }
    t.needsUpdate = true; this.loaded.add(j.file);
  }
  private async run(list: Job[], concurrency: number, track: boolean) {
    let i = 0;
    const worker = async () => { while (i < list.length) { const j = list[i++]; await this.fetchImage(j); if (track) { this.done++; this.onProgress(this.done / this.total); } } };
    await Promise.all(Array.from({ length: concurrency }, worker));
  }
  /** everything the cover and the first spread need, plus all outlines (small JSON) */
  async loadCore() {
    const m = this.manifest, core = this.jobs.filter((j) => j.spread <= 1);
    const ol: [string, string][] = m.pieces.map((p) => [p.id, p.outline]); const ti = (m as any).title; if (ti) ol.push(['title', ti.outline]);
    this.total = core.length + ol.length;
    await Promise.all([
      this.run(core, 6, true),
      ...ol.map(([id, f]) => fetch(this.base + f).then((r) => { if (!r.ok) throw new Error(`Missing asset: ${f}`); return r.json(); }).then((j) => { this.outlines.set(id, j); this.done++; this.onProgress(this.done / this.total); })),
    ]);
    this.validate(1);
  }
  /** later spreads, in order, two images at a time; `onSpread` fires as each spread completes */
  async loadRest(onSpread: (s: number) => void = () => {}) {
    const spreads = [...new Set(this.jobs.filter((j) => j.spread > 1).map((j) => j.spread))].sort((a, b) => a - b);
    for (const s of spreads) { await this.run(this.jobs.filter((j) => j.spread === s), 2, false); try { this.validate(s); } catch (e) { console.warn(e); } onSpread(s); }
  }
  spreadReady(s: number) { return this.jobs.every((j) => j.spread !== s || this.loaded.has(j.file)); }

  /** every piece image's aspect ratio must equal 2·wR / h within 0.5 % */
  validate(spread: number) {
    const bad: string[] = [];
    for (const p of this.manifest.pieces) {
      if ((p.spread ?? 1) !== spread) continue;
      const t = this.textures.get(p.albedo)!; const img = t.image as { width: number; height: number };
      const want = (2 * p.wR) / p.h, got = img.width / img.height;
      if (Math.abs(got / want - 1) > 0.005) bad.push(`${p.albedo}: ${img.width}×${img.height} (aspect ${got.toFixed(3)}) should be ${want.toFixed(3)} = 2·${p.wR}/${p.h}`);
    }
    if (bad.length) throw new Error('Piece art has the wrong proportions:\n' + bad.join('\n'));
  }
  get(file: string) { const t = this.textures.get(file); if (!t) throw new Error(`Texture not loaded: ${file}`); return t; }
}
