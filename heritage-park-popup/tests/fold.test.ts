import { describe, it, expect } from 'vitest';
import { Vector3 } from 'three';
import { foldBasis, fitFailures, halfCorners, PieceDims } from '../src/core/fold';
import manifest from '../public/assets/manifest.json';

const ALL: (PieceDims & { id: string; spread: number })[] = manifest.pieces.map((p: any) => ({ id: p.id, spread: p.spread ?? 1, wR: p.wR, h: p.h, y0: p.y0 }));
const PIECES = ALL;
const SPREADS = [...new Set(ALL.map((p) => p.spread))].map((s) => ALL.filter((p) => p.spread === s));
const SAMPLES = Array.from({ length: 200 }, (_, k) => (Math.PI * k) / 199);

// segment (p,q) vs triangle (a,b,c): Möller–Trumbore with segment bounds; ignores coplanar touching
function segTri(p: Vector3, q: Vector3, a: Vector3, b: Vector3, c: Vector3) {
  const d = q.clone().sub(p), e1 = b.clone().sub(a), e2 = c.clone().sub(a), h = new Vector3().crossVectors(d, e2), det = e1.dot(h);
  if (Math.abs(det) < 1e-9) return false;
  const f = 1 / det, s = p.clone().sub(a), u = f * s.dot(h); if (u < 1e-6 || u > 1 - 1e-6) return false;
  const qv = new Vector3().crossVectors(s, e1), v = f * d.dot(qv); if (v < 1e-6 || u + v > 1 - 1e-6) return false;
  const t = f * e2.dot(qv); return t > 1e-6 && t < 1 - 1e-6;
}
function quadsIntersect(A: Vector3[], B: Vector3[]) {
  const tris = (Q: Vector3[]) => [[Q[0], Q[1], Q[2]], [Q[0], Q[2], Q[3]]];
  for (const [P, Q] of [[A, B], [B, A]]) for (let i = 0; i < 4; i++) for (const [a, b, c] of tris(Q)) if (segTri(P[i], P[(i + 1) % 4], a, b, c)) return true;
  return false;
}

describe('foldBasis', () => {
  it('crease is perpendicular to both base lines for 200 φ samples', () => {
    for (const phi of SAMPLES) { const f = foldBasis(phi); expect(Math.abs(f.c.dot(f.a))).toBeLessThan(1e-9); expect(Math.abs(f.c.dot(f.b))).toBeLessThan(1e-9); }
  });
  it('matches the sanity table (crease elevation)', () => {
    const el = (deg: number) => (Math.asin(foldBasis((deg * Math.PI) / 180).elevation) * 180) / Math.PI;
    expect(el(90)).toBeCloseTo(18.9, 0); expect(el(45)).toBeCloseTo(39.6, 0); expect(el(20)).toBeCloseTo(62.8, 0); expect(el(0)).toBeCloseTo(90, 3);
  });
  it('front normals face the reader when open', () => { const f = foldBasis(0); expect(f.nR.z).toBeGreaterThan(0.9); expect(f.nL.z).toBeGreaterThan(0.9); });
});

describe('fit rules (§3.3)', () => {
  for (const p of PIECES) it(`${p.id} fits on the page`, () => expect(fitFailures(p)).toEqual([]));
});

describe('no penetration (§11 phase 3)', () => {
  for (const PIECES of SPREADS) it(`spread ${PIECES[0].spread}: no two pieces intersect at 200 φ samples`, () => {
    const hits: string[] = [];
    for (const phi of SAMPLES) {
      const fb = foldBasis(phi), C = PIECES.map((p, i) => halfCorners(fb, p, i));
      for (let i = 0; i < PIECES.length; i++) for (let j = i + 1; j < PIECES.length; j++)
        for (const si of ['R', 'L'] as const) for (const sj of ['R', 'L'] as const)
          if (quadsIntersect(C[i][si], C[j][sj])) hits.push(`${PIECES[i].id}.${si} × ${PIECES[j].id}.${sj} @ φ=${phi.toFixed(3)}`);
    }
    expect(hits.slice(0, 5)).toEqual([]);
  });
  for (const PIECES of SPREADS) it(`spread ${PIECES[0].spread}: no piece dips below either page`, () => {
    for (const phi of SAMPLES) {
      const fb = foldBasis(phi);
      PIECES.forEach((p, i) => { const c = halfCorners(fb, p, i); for (const v of c.R) expect(v.y).toBeGreaterThan(-1e-6); for (const v of c.L) expect(v.dot(fb.nPageL)).toBeGreaterThan(-1e-6); });
    }
  });
});
