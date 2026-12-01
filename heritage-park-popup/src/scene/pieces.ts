// Pop-up pieces: each half is a real slab of card (0.8 u) traced from the die-cut alpha (§3.5 A),
// placed every frame from the shared fold basis (§3.1–3.2).
import * as THREE from 'three';
import { ShapeUtils, Vector2 } from 'three';
import type { AssetLoader, Loop, Outline } from '../core/assets';
import { foldBasis, halfMatrices } from '../core/fold';
import { S, clamp01 } from '../core/timeline';
import { pieceFront, pieceBack, cardEdge, paperSet } from './materials';

export const CARD_T = 0.8; // card thickness in design units

/** Build a slab from traced loops. Groups: 0 front cap, 1 back cap, 2 edge walls. */
export function buildHalfGeometry(loops: Loop[], wR: number, h: number, t = CARD_T) {
  const pos: number[] = [], nor: number[] = [], uv: number[] = [], uv1: number[] = [];
  const idxF: number[] = [], idxB: number[] = [], idxE: number[] = [];
  const v = (x: number, y: number, z: number, nx: number, ny: number, nz: number) => {
    pos.push(x * S, y * S, z * S); nor.push(nx, ny, nz);
    uv.push(0.5 + 0.5 * x / wR, y / h); uv1.push(x / 184, y / 184);
    return pos.length / 3 - 1;
  };
  const outers = loops.map((l, i) => ({ l, i })).filter((o) => !o.l.hole);
  for (const { l, i } of outers) {
    const toV = (p: number[]) => { const a: Vector2[] = []; for (let k = 0; k < p.length; k += 2) a.push(new Vector2(p[k], p[k + 1])); return a; };
    let contour = toV(l.pts);
    if (ShapeUtils.isClockWise(contour)) contour = contour.reverse();
    const holes = loops.filter((hl) => hl.hole && hl.parent === i).map((hl) => { let hv = toV(hl.pts); if (!ShapeUtils.isClockWise(hv)) hv = hv.reverse(); return hv; });
    const tris = ShapeUtils.triangulateShape(contour, holes);
    const all = contour.concat(...holes);
    const f0 = all.map((p) => v(p.x, p.y, t / 2, 0, 0, 1));
    const b0 = all.map((p) => v(p.x, p.y, -t / 2, 0, 0, -1));
    for (const [a, b, c] of tris) { idxF.push(f0[a], f0[b], f0[c]); idxB.push(b0[a], b0[c], b0[b]); }
    // edge walls (contour CCW, holes CW → outward normal = (dy, -dx))
    for (const ring of [contour, ...holes]) {
      for (let k = 0; k < ring.length; k++) {
        const p = ring[k], q = ring[(k + 1) % ring.length], dx = q.x - p.x, dy = q.y - p.y, L = Math.hypot(dx, dy) || 1, nx = dy / L, ny = -dx / L;
        const a = v(p.x, p.y, t / 2, nx, ny, 0), b = v(q.x, q.y, t / 2, nx, ny, 0), c = v(q.x, q.y, -t / 2, nx, ny, 0), d = v(p.x, p.y, -t / 2, nx, ny, 0);
        idxE.push(a, d, b, b, d, c);
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('uv1', new THREE.Float32BufferAttribute(uv1, 2));
  g.setIndex([...idxF, ...idxB, ...idxE]);
  g.addGroup(0, idxF.length, 0); g.addGroup(idxF.length, idxB.length, 1); g.addGroup(idxF.length + idxB.length, idxE.length, 2);
  g.computeBoundingSphere();
  // tangents are derived in-shader (no attribute needed for MeshStandardMaterial normal maps)
  return g;
}

export interface PieceRuntime { id: string; i: number; wR: number; h: number; y0: number; R: THREE.Mesh; L: THREE.Mesh; front: THREE.MeshStandardMaterial; hasEmissive: boolean }

export class Pieces {
  group = new THREE.Group();
  list: PieceRuntime[] = [];
  elevation = 0;
  constructor(A: AssetLoader) {
    const P = paperSet(A), edge = cardEdge();
    A.manifest.pieces.forEach((e, i) => {
      const ol = A.outlines.get(e.id) as Outline;
      const albedo = A.get(e.albedo), emissive = e.emissive ? A.get(e.emissive) : null, twinkle = e.twinkle ? A.get(e.twinkle) : null;
      const front = pieceFront(A, P, albedo, emissive, twinkle, 2 * e.wR, e.h, i + 1);
      const back = pieceBack(A, P, i + 3);
      const dist = new THREE.MeshDistanceMaterial({ map: albedo, alphaTest: 0.5 });
      const depth = new THREE.MeshDepthMaterial({ map: albedo, alphaTest: 0.5, depthPacking: THREE.RGBADepthPacking });
      const mk = (loops: Loop[]) => {
        const m = new THREE.Mesh(buildHalfGeometry(loops, e.wR, e.h), [front, back, edge]);
        m.castShadow = m.receiveShadow = true; m.customDistanceMaterial = dist; m.customDepthMaterial = depth;
        m.matrixAutoUpdate = false; m.name = `${e.id}`;
        this.group.add(m); return m;
      };
      this.list.push({ id: e.id, i, wR: e.wR, h: e.h, y0: e.y0, R: mk(ol.R), L: mk(ol.L), front, hasEmissive: !!emissive });
    });
  }
  /** place every half from the cover angle φ */
  update(phi: number) {
    const fb = foldBasis(phi);
    this.elevation = fb.elevation;
    const glow = 2.2 * clamp01((fb.elevation - 0.72) / 0.28);
    for (const p of this.list) {
      const { R, L } = halfMatrices(fb, p, p.i, S);
      p.R.matrix.copy(R); p.L.matrix.copy(L);
      p.R.matrixWorldNeedsUpdate = p.L.matrixWorldNeedsUpdate = true;
      if (p.hasEmissive) p.front.emissiveIntensity = glow;
    }
    return fb;
  }
}
