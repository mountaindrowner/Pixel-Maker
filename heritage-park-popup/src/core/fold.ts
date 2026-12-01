// V-fold mechanics (spec §3) - pure math, no rendering. Three.js axes: x right, y up, z toward reader.
// Every piece shares α = 70°, so all pieces are translated copies of one dihedral shape at every
// instant: they stay parallel and cannot intersect.
import { Vector3, Matrix4 } from 'three';

export const ALPHA = (70 * Math.PI) / 180;
export const sA = Math.sin(ALPHA), cA = Math.cos(ALPHA);

export interface FoldBasis { a: Vector3; b: Vector3; negB: Vector3; c: Vector3; nR: Vector3; nL: Vector3; nPageL: Vector3; elevation: number; phi: number }

/** φ: π (closed) → 0 (open). */
export function foldBasis(phi: number): FoldBasis {
  const p = Math.min(Math.max(phi, 0), Math.PI - 0.002);
  const sp = Math.sin(p), cp = Math.cos(p);
  const a = new Vector3(sA, 0, cA);                                                   // right base line
  const b = new Vector3(-sA * cp, sA * sp, cA);                                       // left base line (on the cover)
  const c = new Vector3(sA * cA * sp, sA * cA * (1 + cp), -sA * sA * sp).normalize(); // crease
  const nR = new Vector3().crossVectors(a, c);
  const negB = b.clone().negate();
  const nL = new Vector3().crossVectors(negB, c);
  const nPageL = new Vector3(Math.sin(p), Math.cos(p), 0);
  return { a, b, negB, c, nR, nL, nPageL, elevation: c.y, phi: p };
}

export interface PieceDims { wR: number; h: number; y0: number }

/** z-stacking while flat (design units): front pieces lie on top, collapsing as pieces stand */
export const zOffset = (i: number, elevation: number) => (0.5 + 0.75 * i) * (1 - elevation) + 0.35;

/**
 * World matrices (in design units; caller scales by S) for both halves of piece i.
 * Right half local frame: x along base line a (0..wR), y along crease c (0..h), z = front normal.
 * Left half local frame: x along -b (-wR..0), so local x=-wR is the outer foot.
 *
 * Stacking offset: the prototype lifted the right half along +y and the left half along the page
 * bisector, which lets a back piece's left half cross a front piece's right half while the cover is
 * between ~120° and 180°. Here both halves share one crease foot, moved by zOff along the bisector of
 * the two half normals (into the V). Each piece then nests inside the V of the piece behind it, so
 * the halves never cross (see tests/fold.test.ts), and the crease stays a single joined edge.
 */
export function halfMatrices(fb: FoldBasis, piece: PieceDims, i: number, scale = 1) {
  const z = zOffset(i, fb.elevation);
  const w = fb.nR.clone().add(fb.nL);
  if (w.lengthSq() < 1e-8) w.set(0, 1, 0);
  w.normalize();
  const O = new Vector3(0, 0, piece.y0 - 320).addScaledVector(w, z).multiplyScalar(scale);
  const R = new Matrix4().makeBasis(fb.a, fb.c, fb.nR).setPosition(O);
  const L = new Matrix4().makeBasis(fb.negB, fb.c, fb.nL).setPosition(O);
  return { R, L, zOff: z, inward: w };
}

/** world-space corners (design units) of each half: [crease foot, outer foot, outer top, crease top] */
export function halfCorners(fb: FoldBasis, piece: PieceDims, i: number) {
  const { R, L } = halfMatrices(fb, piece, i, 1);
  const r = [[0, 0], [piece.wR, 0], [piece.wR, piece.h], [0, piece.h]].map(([x, y]) => new Vector3(x, y, 0).applyMatrix4(R));
  const l = [[0, 0], [-piece.wR, 0], [-piece.wR, piece.h], [0, piece.h]].map(([x, y]) => new Vector3(x, y, 0).applyMatrix4(L));
  return { R: r, L: l };
}

/** Fit rules (§3.3). Returns a list of failures (empty = fits). */
export function fitFailures(p: PieceDims & { id?: string }) {
  const f: string[] = [];
  if (!(p.y0 >= p.h * sA - 1e-9)) f.push(`${p.id}: folded flat runs off the head (y0 ${p.y0} < h·sinα ${(p.h * sA).toFixed(1)})`);
  if (!(p.wR * sA + p.h * cA <= 500 + 1e-9)) f.push(`${p.id}: folded flat overhangs the fore-edge (${(p.wR * sA + p.h * cA).toFixed(1)} > 500)`);
  if (!(p.y0 + p.wR * cA <= 640 + 1e-9)) f.push(`${p.id}: open, outer feet leave the page (${(p.y0 + p.wR * cA).toFixed(1)} > 640)`);
  return f;
}
