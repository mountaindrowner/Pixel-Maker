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

export class AssetLoader {
  base: string; half: boolean; manifest!: Manifest;
  private total = 0; private done = 0; onProgress: (p: number) => void = () => {};
  private loader = new THREE.TextureLoader();
  textures = new Map<string, THREE.Texture>();
  outlines = new Map<string, Outline>();
  constructor(base = 'assets/', half = false) { this.base = base; this.half = half; }

  async loadManifest() {
    const r = await fetch(this.base + 'manifest.json');
    if (!r.ok) throw new Error(`Could not load the asset manifest (${r.status}).`);
    this.manifest = await r.json();
    return this.manifest;
  }
  private bump() { this.done++; this.onProgress(this.done / this.total); }
  private url(file: string, allowHalf = true) { return this.base + (this.half && allowHalf && !file.endsWith('.json') && !file.includes('twinkle') ? 'half/' : '') + file; }

  private tex(file: string, { srgb = false, allowHalf = true } = {}): Promise<THREE.Texture> {
    return new Promise((res, rej) => {
      this.loader.load(this.url(file, allowHalf), (t) => {
        t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
        t.needsUpdate = true; this.textures.set(file, t); this.bump(); res(t);
      }, undefined, () => rej(new Error(`Missing asset: ${file}`)));
    });
  }

  async loadAll() {
    const m = this.manifest;
    const jobs: Promise<unknown>[] = [];
    const T = (f: string | null | undefined, o?: { srgb?: boolean; allowHalf?: boolean }) => { if (f) { this.total++; jobs.push(this.tex(f, o)); } };
    for (const p of m.pieces) {
      T(p.albedo, { srgb: true }); T(p.emissive, { srgb: true }); T(p.twinkle, { allowHalf: false });
      this.total++;
      jobs.push(fetch(this.base + p.outline).then((r) => { if (!r.ok) throw new Error(`Missing asset: ${p.outline}`); return r.json(); }).then((j) => { this.outlines.set(p.id, j); this.bump(); }));
    }
    const ti = (m as any).title;
    if (ti) { T(ti.albedo, { srgb: true }); T(ti.foil); this.total++; jobs.push(fetch(this.base + ti.outline).then((r) => { if (!r.ok) throw new Error(`Missing asset: ${ti.outline}`); return r.json(); }).then((j) => { this.outlines.set('title', j); this.bump(); })); }
    T(m.cardBack, { srgb: true }); T(m.pages, { srgb: true });
    for (const f of (m as any).spreadPages ?? []) if (f !== m.pages) T(f, { srgb: true });
    T(m.cover.albedo, { srgb: true }); T(m.cover.foil); T(m.cover.normal); T(m.cover.roughness);
    m.materials.paper.forEach((f) => T(f, { srgb: f.includes('detail') }));
    T(m.materials.wood[0], { srgb: true }); T(m.materials.wood[1]); T(m.materials.wood[2]);
    T(m.materials.linen[0], { srgb: true }); T(m.materials.linen[1]);
    T(m.materials.wax[0], { srgb: true }); T(m.materials.wax[1]);
    T(m.materials.pageEdge, { srgb: true });
    T(m.fx.flame, { srgb: true }); T(m.fx.glow); T(m.fx.sparkle); T(m.fx.bokeh, { srgb: true });
    await Promise.all(jobs);
    this.validate();
  }

  /** every piece image's aspect ratio must equal 2·wR / h within 0.5 % */
  validate() {
    const bad: string[] = [];
    for (const p of this.manifest.pieces) {
      const t = this.textures.get(p.albedo)!; const img = t.image as HTMLImageElement;
      const want = (2 * p.wR) / p.h, got = img.width / img.height;
      if (Math.abs(got / want - 1) > 0.005) bad.push(`${p.albedo}: ${img.width}×${img.height} (aspect ${got.toFixed(3)}) should be ${want.toFixed(3)} = 2·${p.wR}/${p.h}`);
    }
    if (bad.length) throw new Error('Piece art has the wrong proportions:\n' + bad.join('\n'));
  }
  get(file: string) { const t = this.textures.get(file); if (!t) throw new Error(`Texture not loaded: ${file}`); return t; }
}
