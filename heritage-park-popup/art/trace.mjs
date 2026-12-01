// Marching-squares outline tracing of a die-cut alpha, per V-fold half (spec §3.5 option A).
// Output loops are in design units, in each half's local frame: x along the base line
// (right half 0..wR, left half -wR..0, crease at x = 0), y up from the base (0..h).

function marching(g, W, H, iso = 0.5) {
  // g: Float32Array (W*H) sample grid, already zero-padded on all sides
  const segs = []; // [edgeA, edgeB, ax, ay, bx, by]
  const v = (i, j) => g[j * W + i];
  const ex = (i, j) => { const a = v(i, j), b = v(i + 1, j); const t = (iso - a) / (b - a); return [i + t, j]; };
  const ey = (i, j) => { const a = v(i, j), b = v(i, j + 1); const t = (iso - a) / (b - a); return [i, j + t]; };
  const idH = (i, j) => (j * W + i) * 2, idV = (i, j) => (j * W + i) * 2 + 1;
  for (let j = 0; j < H - 1; j++) for (let i = 0; i < W - 1; i++) {
    const a = v(i, j) >= iso, b = v(i + 1, j) >= iso, c = v(i + 1, j + 1) >= iso, d = v(i, j + 1) >= iso;
    const k = (a ? 8 : 0) | (b ? 4 : 0) | (c ? 2 : 0) | (d ? 1 : 0);
    if (k === 0 || k === 15) continue;
    const T = [idH(i, j), ex(i, j)], R = [idV(i + 1, j), ey(i + 1, j)], Bm = [idH(i, j + 1), ex(i, j + 1)], L = [idV(i, j), ey(i, j)];
    const add = (p, q) => segs.push([p[0], q[0], p[1][0], p[1][1], q[1][0], q[1][1]]);
    const centre = (v(i, j) + v(i + 1, j) + v(i + 1, j + 1) + v(i, j + 1)) / 4 >= iso;
    switch (k) {
      case 1: case 14: add(L, Bm); break;
      case 2: case 13: add(Bm, R); break;
      case 3: case 12: add(L, R); break;
      case 4: case 11: add(T, R); break;
      case 6: case 9: add(T, Bm); break;
      case 7: case 8: add(L, T); break;
      case 5: if (centre) { add(L, T); add(Bm, R); } else { add(L, Bm); add(T, R); } break;
      case 10: if (centre) { add(T, R); add(L, Bm); } else { add(L, T); add(Bm, R); } break;
    }
  }
  // link segments into closed loops
  const byEdge = new Map();
  segs.forEach((s, n) => { for (const e of [s[0], s[1]]) { const l = byEdge.get(e); if (l) l.push(n); else byEdge.set(e, [n]); } });
  const used = new Uint8Array(segs.length), loops = [];
  for (let n0 = 0; n0 < segs.length; n0++) {
    if (used[n0]) continue;
    used[n0] = 1; const s0 = segs[n0]; const pts = [s0[2], s0[3], s0[4], s0[5]];
    let edge = s0[1];
    for (let guard = 0; guard < segs.length; guard++) {
      const cand = byEdge.get(edge).find((m) => !used[m]);
      if (cand === undefined) break;
      used[cand] = 1; const s = segs[cand];
      if (s[0] === edge) { pts.push(s[4], s[5]); edge = s[1]; } else { pts.push(s[2], s[3]); edge = s[0]; }
    }
    if (pts.length >= 8) loops.push(pts);
  }
  return loops;
}

function rdp(pts, eps) {
  // pts: flat [x,y,...] closed loop (last == first-ish). returns simplified flat array
  const n = pts.length / 2; if (n < 4) return pts;
  const keep = new Uint8Array(n); keep[0] = 1; keep[n - 1] = 1;
  // split closed loop at the farthest point from p0 to avoid degenerate chords
  let far = 0, fd = -1; for (let i = 1; i < n; i++) { const d = (pts[i * 2] - pts[0]) ** 2 + (pts[i * 2 + 1] - pts[1]) ** 2; if (d > fd) { fd = d; far = i; } }
  keep[far] = 1;
  const stack = [[0, far], [far, n - 1]];
  while (stack.length) {
    const [s, e] = stack.pop(); if (e <= s + 1) continue;
    const ax = pts[s * 2], ay = pts[s * 2 + 1], bx = pts[e * 2], by = pts[e * 2 + 1], dx = bx - ax, dy = by - ay, L = Math.hypot(dx, dy) || 1e-9;
    let mi = -1, md = 0;
    for (let i = s + 1; i < e; i++) { const d = Math.abs((pts[i * 2] - ax) * dy - (pts[i * 2 + 1] - ay) * dx) / L; if (d > md) { md = d; mi = i; } }
    if (md > eps) { keep[mi] = 1; stack.push([s, mi], [mi, e]); }
  }
  const out = []; for (let i = 0; i < n - 1; i++) if (keep[i]) out.push(pts[i * 2], pts[i * 2 + 1]);
  return out;
}
const area = (p) => { let s = 0; for (let i = 0, n = p.length / 2; i < n; i++) { const j = (i + 1) % n; s += p[i * 2] * p[j * 2 + 1] - p[j * 2] * p[i * 2 + 1]; } return s / 2; };
function inside(p, x, y) { let c = false; for (let i = 0, n = p.length / 2, j = n - 1; i < n; j = i++) { const xi = p[i * 2], yi = p[i * 2 + 1], xj = p[j * 2], yj = p[j * 2 + 1]; if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) c = !c; } return c; }

/**
 * @param cut Float32Array alpha at PX px/u, size W×H (full piece)
 * @returns {{L: Loop[], R: Loop[]}} loops with {pts:[x,y..], parent:index|-1, hole:bool}
 */
export function traceHalves(cut, W, H, PX, wR, h, { res = 2, eps = 0.3 } = {}) {
  const f = PX / res, gw = Math.round(W / f), gh = Math.round(H / f);
  const g = new Float32Array(gw * gh);
  for (let j = 0; j < gh; j++) for (let i = 0; i < gw; i++) {
    let s = 0; for (let y = 0; y < f; y++) for (let x = 0; x < f; x++) s += cut[(j * f + y) * W + i * f + x];
    g[j * gw + i] = s / (f * f);
  }
  const out = {};
  for (const side of ['L', 'R']) {
    const c0 = side === 'L' ? 0 : gw / 2, cw = gw / 2, PW = cw + 2, PH = gh + 2, pg = new Float32Array(PW * PH);
    for (let j = 0; j < gh; j++) for (let i = 0; i < cw; i++) pg[(j + 1) * PW + i + 1] = g[j * gw + c0 + i];
    const loops = marching(pg, PW, PH).map((pts) => {
      const q = [];
      for (let k = 0; k < pts.length; k += 2) {
        const gx = pts[k] - 1 + 0.5, gy = pts[k + 1] - 1 + 0.5; // sample centre offsets
        let u = gx / res + (side === 'L' ? -wR : 0), v = h - gy / res;
        if (Math.abs(u) < 0.02) u = 0; if (Math.abs(v) < 0.02) v = 0;
        q.push(+u.toFixed(3), +v.toFixed(3));
      }
      return rdp(q, eps);
    }).filter((p) => p.length >= 6 && Math.abs(area(p)) > 0.6);
    // nesting: parent = smallest containing loop
    const A = loops.map((p) => Math.abs(area(p)));
    const info = loops.map((p, i) => {
      let parent = -1, pa = Infinity;
      for (let k = 0; k < loops.length; k++) if (k !== i && A[k] > A[i] && A[k] < pa && inside(loops[k], p[0], p[1])) { parent = k; pa = A[k]; }
      return { parent };
    });
    const depth = (i) => (info[i].parent < 0 ? 0 : 1 + depth(info[i].parent));
    out[side] = loops.map((p, i) => ({ pts: p, parent: info[i].parent, hole: depth(i) % 2 === 1 }));
  }
  return out;
}
