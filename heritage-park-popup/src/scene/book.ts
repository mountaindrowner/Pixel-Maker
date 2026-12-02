// Table, book body, cover group with its gutter pivot, pages, spine and glue tabs (spec §2.2, §6).
import * as THREE from 'three';
import type { AssetLoader } from '../core/assets';
import { S } from '../core/timeline';
import { sA, cA } from '../core/fold';
import { pageMaterial, paperSet, linenMaterial, pageEdgeMaterial, coverMaterial, woodMaterial, cardEdge } from './materials';

const u = (v: number) => v * S;
export const LEAF_T = 1.2; // leaf board thickness (u)
/** pivot height of leaf k (u): stacked on the right when flat there, re-stacked on the left once turned */
export function leafHeight(k: number, th: number, n: number) {
  const right = (n - k) * (LEAF_T + 0.15), left = 0.15 + k * (LEAF_T + 0.15);
  return right + (left - right) * (th / Math.PI);
}

/** flat page (x0..x1 × z −320..320 design u) with a gutter curve: the 3 % nearest the gutter bends down 2 u */
function pageGeometry(x0: number, x1: number, uv0: number, uv1: number) {
  const xs: number[] = [];
  const gutterAt = Math.abs(x0) < Math.abs(x1) ? x0 : x1;
  for (let x = x0; x <= x1 + 1e-6; ) { xs.push(x); const d = Math.abs(x - gutterAt); x += d < 18 ? 1.5 : 25; }
  if (xs[xs.length - 1] < x1) xs.push(x1);
  const zs = [-320, -160, 0, 160, 320];
  const pos: number[] = [], uv: number[] = [], idx: number[] = [];
  for (const z of zs) for (const x of xs) {
    const d = Math.abs(x - gutterAt), y = d < 15 ? -2 * (1 - d / 15) ** 2 : 0;
    pos.push(u(x), u(y), u(z)); uv.push(uv0 + (uv1 - uv0) * (x - x0) / (x1 - x0), 1 - (z + 320) / 640);
  }
  const nx = xs.length;
  for (let j = 0; j < zs.length - 1; j++) for (let i = 0; i < nx - 1; i++) { const a = j * nx + i, b = a + 1, c = a + nx, d = c + 1; idx.push(a, c, b, b, c, d); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx); g.computeVertexNormals(); return g;
}

/** box in design units with per-face materials: [+x, -x, +y, -y, +z, -z] */
function box(w: number, h: number, d: number, mats: THREE.Material | THREE.Material[]) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(u(w), u(h), u(d)), mats);
  m.castShadow = m.receiveShadow = true; return m;
}

export class Book {
  group = new THREE.Group();
  cover = new THREE.Group();     // pivot at the gutter; rotation.z = −φ
  /** turning leaves: leaf k carries spread k's right page on its front and spread k+1's left page on its back */
  leaves: THREE.Group[] = [];
  /** meshes printed with each spread's page art (index = spread − 1), hidden while that spread is unloaded */
  spreadMeshes: THREE.Mesh[][] = [];
  spine!: THREE.Mesh;
  contact!: THREE.Mesh;
  table!: THREE.Mesh;
  constructor(A: AssetLoader) {
    const P = paperSet(A);
    const sp: string[] = (A.manifest as any).spreadPages ?? [A.manifest.pages];
    const pages = sp.map((f) => pageMaterial(A, P, f));
    const page = pages[0], lastPage = pages[pages.length - 1];
    const linen = linenMaterial(A, 508 / 92, 656 / 92), linenEdge = linenMaterial(A, 656 / 92, 12 / 92);
    const edgeL = pageEdgeMaterial(A, 640 / 64), edgeS = pageEdgeMaterial(A, 500 / 64);
    const coverMat = coverMaterial(A);
    // ---------- right side: board Z −12..−8, page block −8..0, page at 0 ----------
    const pageR = new THREE.Mesh(pageGeometry(0, 500, 0.5, 1), lastPage); pageR.receiveShadow = true; pageR.castShadow = true;
    const blockR = box(500, 8, 640, [edgeL, linen, linen, linen, edgeS, edgeS]); blockR.position.set(u(250), u(-4.05), 0);
    const boardR = box(508, 4, 656, [linenEdge, linenEdge, linen, linen, linenEdge, linenEdge]); boardR.position.set(u(254), u(-10), 0);
    this.group.add(pageR, blockR, boardR);
    // ---------- cover (built open, extending to −x) ----------
    const pageL = new THREE.Mesh(pageGeometry(-500, 0, 0, 0.5), page); pageL.receiveShadow = true; pageL.castShadow = true;
    const blockL = box(500, 8, 640, [linen, edgeL, linen, linen, edgeS, edgeS]); blockL.position.set(u(-250), u(-4.05), 0);
    const boardL = box(508, 4, 656, [linenEdge, linenEdge, linen, coverMat, linenEdge, linenEdge]); boardL.position.set(u(-254), u(-10), 0);
    // the -y face of the board is the cloth cover: map u across 508 u from the spine (x=0) to the fore-edge
    const bg = boardL.geometry as THREE.BufferGeometry, uvA = bg.getAttribute('uv') as THREE.BufferAttribute, pA = bg.getAttribute('position') as THREE.BufferAttribute;
    for (let i = 0; i < uvA.count; i++) {
      if (bg.getAttribute('normal').getY(i) < -0.5) { const x = pA.getX(i) / S + (-254), z = pA.getZ(i) / S; uvA.setXY(i, -x / 508, 1 - (z + 328) / 656); }
    }
    uvA.needsUpdate = true;
    this.spreadMeshes = pages.map(() => []); this.spreadMeshes[0].push(pageL); this.spreadMeshes[pages.length - 1].push(pageR);
    this.cover.add(pageL, blockL, boardL);
    this.group.add(this.cover);
    // ---------- leaves (thin boards) hinged at the gutter ----------
    for (let k = 0; k < pages.length - 1; k++) {
      const leaf = new THREE.Group();
      const front = new THREE.Mesh(pageGeometry(0, 500, 0.5, 1), pages[k]);
      const bgeo = pageGeometry(-500, 0, 0, 0.5); bgeo.rotateZ(Math.PI); bgeo.translate(0, -u(LEAF_T), 0);
      const back = new THREE.Mesh(bgeo, pages[k + 1]);
      // the leaf's edges only: its top and bottom are the printed pages (no coplanar faces to flicker)
      const hidden = new THREE.MeshBasicMaterial({ visible: false });
      const edge = box(500, LEAF_T, 640, [edgeL, edgeL, hidden, hidden, edgeS, edgeS]); edge.position.set(u(250), -u(LEAF_T / 2), 0);
      for (const m of [front, back]) { m.receiveShadow = true; m.castShadow = true; }
      this.spreadMeshes[k].push(front); this.spreadMeshes[k + 1].push(back);
      leaf.add(front, back, edge);
      this.leaves.push(leaf); this.group.add(leaf);
    }
    // ---------- glue tabs: 9 u card strips where each half's base is glued (toward the reader) ----------
    const tabMat = cardEdge();
    for (const e of A.manifest.pieces) {
      for (const side of [1, -1]) {
        const dir = new THREE.Vector3(side * sA, 0, cA), perp = new THREE.Vector3(-side * cA, 0, sA).multiplyScalar(9);
        const L = e.wR * 0.97, o = new THREE.Vector3(side * 2, 0.12, e.y0 - 320);
        const a = o.clone(), b = o.clone().addScaledVector(dir, L), c = b.clone().add(perp), d = a.clone().addScaledVector(perp, 0.3);
        const g = new THREE.BufferGeometry().setFromPoints([a, b, c, a, c, d].map((p) => p.multiplyScalar(S)));
        if (side < 0) g.index = null;
        const idx = side > 0 ? [0, 2, 1, 3, 5, 4] : [0, 1, 2, 3, 4, 5];
        g.setIndex(idx); g.computeVertexNormals();
        const m = new THREE.Mesh(g, tabMat); m.receiveShadow = true;
        if ((e as any).spread && (e as any).spread !== 1) continue;
        (side > 0 ? (this.leaves[0] ?? this.group) : this.cover).add(m);
      }
    }
    // ---------- spine: a cloth strip joining both boards, re-shaped every frame ----------
    const sg = new THREE.PlaneGeometry(1, u(656), 1, 14);
    this.spine = new THREE.Mesh(sg, linenMaterial(A, 1, 656 / 92)); (this.spine.material as THREE.Material).side = THREE.DoubleSide;
    this.spine.castShadow = this.spine.receiveShadow = true; this.group.add(this.spine);
    // ---------- table (walnut), contact shadow ----------
    const tw = 3600, td = 2400;
    const top = new THREE.Mesh(new THREE.BoxGeometry(u(tw), u(70), u(td)), [new THREE.MeshStandardMaterial({ color: 0x1a0d06, roughness: 0.6 }), new THREE.MeshStandardMaterial({ color: 0x1a0d06, roughness: 0.6 }), woodMaterial(A, tw / 1472), new THREE.MeshStandardMaterial({ color: 0x050302 }), new THREE.MeshStandardMaterial({ color: 0x24120a, roughness: 0.5 }), new THREE.MeshStandardMaterial({ color: 0x24120a, roughness: 0.5 })]);
    // planks run toward the camera: the texture v axis follows z (box top face uv already maps v along z)
    top.position.set(0, u(-14 - 35), u(-260)); top.receiveShadow = true; this.table = top; this.group.add(top);
    const cs = document.createElement('canvas'); cs.width = cs.height = 256; const cx = cs.getContext('2d')!;
    const gr = cx.createRadialGradient(128, 128, 0, 128, 128, 128); gr.addColorStop(0, 'rgba(0,0,0,.62)'); gr.addColorStop(0.55, 'rgba(0,0,0,.4)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); cx.fillStyle = gr; cx.fillRect(0, 0, 256, 256);
    const ct = new THREE.CanvasTexture(cs);
    this.contact = new THREE.Mesh(new THREE.PlaneGeometry(u(1120), u(760)), new THREE.MeshBasicMaterial({ map: ct, transparent: true, depthWrite: false, toneMapped: false }));
    this.contact.rotation.x = -Math.PI / 2; this.contact.position.y = u(-12.95); this.contact.renderOrder = -1; this.group.add(this.contact);
  }

  update(phi: number, open: number, leafAngles: number[] = []) {
    this.cover.rotation.z = -phi;
    this.cover.position.y = u(this.leaves.length * (LEAF_T + 0.15) * (phi / Math.PI));
    this.leaves.forEach((leaf, k) => {
      const th = leafAngles[k] ?? 0;
      leaf.rotation.z = th; leaf.position.y = u(leafHeight(k, th, this.leaves.length));
    });
    // spine: quadratic arc between the outer gutter corners of both boards
    const P0 = new THREE.Vector2(0, -12), P1 = new THREE.Vector2(-12 * Math.sin(phi), -12 * Math.cos(phi));
    const uR = new THREE.Vector2(1, 0), uL = new THREE.Vector2(-Math.cos(phi), Math.sin(phi)), sum = uR.clone().add(uL);
    const d = sum.lengthSq() > 1e-6 ? sum.normalize().negate() : new THREE.Vector2(0, -1);
    const C = P0.clone().add(P1).multiplyScalar(0.5).addScaledVector(d, 0.62 * P0.distanceTo(P1) + 0.6);
    const pos = this.spine.geometry.getAttribute('position') as THREE.BufferAttribute;
    const segs = 14, row = 2;
    for (let j = 0; j <= segs; j++) {
      const t = j / segs, x = (1 - t) ** 2 * P0.x + 2 * (1 - t) * t * C.x + t * t * P1.x, y = (1 - t) ** 2 * P0.y + 2 * (1 - t) * t * C.y + t * t * P1.y;
      for (let k = 0; k < row; k++) { const i = j * row + k; pos.setXYZ(i, u(x), u(y), u(k === 0 ? -328 : 328)); }
    }
    pos.needsUpdate = true; this.spine.geometry.computeVertexNormals(); this.spine.geometry.computeBoundingSphere();
    // contact shadow follows the book footprint (prototype: shifts with the closed book, widens as it opens)
    this.contact.position.x = u(40 + 254 * (1 - open)); this.contact.position.z = u(-30);
    this.contact.scale.x = 0.52 + 0.48 * open;
  }
}
