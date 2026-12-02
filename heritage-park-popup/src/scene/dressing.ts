// Table dressing: a crimson velvet runner with gold braid under the book and candles, and a pine
// garland (needle sprigs, berries, pinecones, gold baubles, twinkling fairy lights) curving in front.
import * as THREE from 'three';
import type { AssetLoader } from '../core/assets';
import { S, rng, noise1 } from '../core/timeline';
import { tiled } from './materials';

const u = (v: number) => v * S;
const TABLE_Y = -14;

/** needle sprig: a twig with needles on both sides, drawn once into a canvas (alpha cut-out) */
let _sprig: THREE.CanvasTexture | null = null;
export function sprigTexture() {
  if (_sprig) return _sprig;
  const N = 256, c = document.createElement('canvas'); c.width = c.height = N;
  const x = c.getContext('2d')!, r = rng(907);
  x.lineCap = 'round';
  const twig = (x0: number, y0: number, x1: number, y1: number, len: number, w: number) => {
    x.strokeStyle = '#4a3320'; x.lineWidth = w; x.beginPath(); x.moveTo(x0, y0); x.lineTo(x1, y1); x.stroke();
    const n = Math.floor(Math.hypot(x1 - x0, y1 - y0) / 3.2), ang = Math.atan2(y1 - y0, x1 - x0);
    for (let i = 1; i < n; i++) {
      const t = i / n, px = x0 + (x1 - x0) * t, py = y0 + (y1 - y0) * t, l = len * (0.55 + 0.45 * Math.sin(Math.PI * Math.min(1, t * 1.2)));
      for (const sg of [-1, 1]) {
        const a = ang + sg * (0.75 + r() * 0.25) + (r() - 0.5) * 0.2;
        const g = 70 + r() * 70 | 0;
        x.strokeStyle = `rgb(${20 + r() * 25 | 0},${g},${40 + r() * 30 | 0})`; x.lineWidth = 2.2 + r();
        x.beginPath(); x.moveTo(px, py); x.lineTo(px + Math.cos(a) * l, py + Math.sin(a) * l); x.stroke();
      }
    }
  };
  twig(20, 128, 236, 128, 34, 4);
  twig(80, 128, 170, 70, 24, 2.5); twig(120, 128, 200, 186, 24, 2.5); twig(60, 128, 120, 190, 20, 2);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return (_sprig = t);
}

export class Dressing {
  group = new THREE.Group();
  private bulbs!: THREE.InstancedMesh; private bulbPh: number[] = []; private bulbCol: THREE.Color[] = [];
  constructor(A: AssetLoader) {
    this.runner(A);
    this.garland();
  }

  private runner(A: AssetLoader) {
    // velvet runner across the table under the book (x −1700..1700 u, z −470..470 u), soft folds away from the book
    const W = 3400, D = 940, g = new THREE.PlaneGeometry(u(W), u(D), 170, 47);
    g.rotateX(-Math.PI / 2);
    const p = g.getAttribute('position') as THREE.BufferAttribute;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i) / S, z = p.getZ(i) / S;
      const away = Math.min(1, Math.max(0, (Math.abs(x) - 700) / 250));
      const fold = (Math.sin(x * 0.011 + noise1(z * 0.004, 3) * 4) * 1.6 + (noise1(x * 0.006, 7) - 0.5) * 3) * away;
      const edge = Math.max(0, (Math.abs(z) - 440) / 30); // hem rolls down to the table
      p.setY(i, u(TABLE_Y + 0.9 + Math.max(0, fold) * 0.9 - edge * 0.8));
    }
    g.computeVertexNormals();
    const [, nrm] = A.manifest.materials.paper;
    const velvet = new THREE.MeshPhysicalMaterial({
      color: 0x2c050c, roughness: 0.9, sheen: 1, sheenColor: new THREE.Color(0xc0303f), sheenRoughness: 0.32,
      normalMap: tiled(A.get(nrm), W / 260, D / 260, 0.3, 0.6), normalScale: new THREE.Vector2(0.35, 0.35), envMapIntensity: 0.25,
    });
    const m = new THREE.Mesh(g, velvet); m.receiveShadow = true; m.name = 'runner'; this.group.add(m);
    // gold braid along both long edges
    const gold = new THREE.MeshStandardMaterial({ color: 0xc9973f, metalness: 1, roughness: 0.38, envMapIntensity: 1.2 });
    for (const z of [-462, 462]) {
      const pts: THREE.Vector3[] = []; for (let x = -1700; x <= 1700; x += 40) pts.push(new THREE.Vector3(u(x), u(TABLE_Y + 1.6), u(z)));
      const br = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 85, u(3.2), 6), gold); br.receiveShadow = true; this.group.add(br);
    }
  }

  private garland() {
    // a loose swag in front of the book from candle to candle, wrapping round each candle base
    const P = (x: number, z: number) => new THREE.Vector3(u(x), u(TABLE_Y + 17), u(z));
    const curve = new THREE.CatmullRomCurve3([
      // stays ≥ 100 u in front of the book's bottom edge (z = 336) and in front of both candle dishes
      P(-1150, 90), P(-920, 260), P(-740, 410), P(-570, 445), P(-380, 468), P(-180, 482), P(0, 488),
      P(180, 482), P(380, 468), P(590, 445), P(760, 410), P(940, 260), P(1160, 90),
    ], false, 'centripetal');
    const L = curve.getLength() / S, r = rng(1771);
    const sprigGeo = new THREE.PlaneGeometry(u(70), u(70));
    const cross = sprigGeo.clone().rotateX(Math.PI / 2);
    const merged = mergeTwo(sprigGeo, cross);
    const mat = new THREE.MeshStandardMaterial({ map: sprigTexture(), alphaTest: 0.45, side: THREE.DoubleSide, roughness: 0.62, envMapIntensity: 0.2 });
    const count = Math.floor(L / 3.6);
    const sprigs = new THREE.InstancedMesh(merged, mat, count);
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), s = new THREE.Vector3(), tan = new THREE.Vector3(), pos = new THREE.Vector3();
    for (let i = 0; i < count; i++) {
      const t = (i + r()) / count; curve.getPointAt(t, pos); curve.getTangentAt(t, tan);
      const yaw = Math.atan2(-tan.z, tan.x) + (r() < 0.5 ? 0 : Math.PI) + (r() - 0.5) * 1.6;
      e.set((r() - 0.5) * 0.9, yaw, (r() - 0.3) * 0.8); q.setFromEuler(e);
      const off = new THREE.Vector3((r() - 0.5) * 34, (r() - 0.3) * 22, (r() - 0.5) * 34).multiplyScalar(S);
      const k = 0.65 + r() * 0.6; s.set(k, k, k);
      m.compose(pos.clone().add(off), q, s); sprigs.setMatrixAt(i, m);
      const shade = 0.75 + r() * 0.4; sprigs.setColorAt(i, new THREE.Color(shade, shade, shade));
    }
    sprigs.castShadow = false; sprigs.receiveShadow = true; this.group.add(sprigs);
    // red berry clusters, gold & red baubles, pinecones
    const berry = new THREE.InstancedMesh(new THREE.SphereGeometry(u(3.2), 10, 8), new THREE.MeshPhysicalMaterial({ color: 0xb3101e, roughness: 0.25, clearcoat: 0.6, envMapIntensity: 0.8 }), 240);
    let bi = 0;
    for (let c = 0; c < 48; c++) {
      const t = (c + 0.5) / 48; curve.getPointAt(t, pos);
      for (let k = 0; k < 5; k++) { m.makeTranslation(pos.x + u((r() - 0.5) * 12), pos.y + u(8 + r() * 6), pos.z + u((r() - 0.5) * 12 + 6)); berry.setMatrixAt(bi++, m); }
    }
    berry.receiveShadow = true; this.group.add(berry);
    const bau = new THREE.InstancedMesh(new THREE.SphereGeometry(u(8), 20, 14), new THREE.MeshStandardMaterial({ metalness: 1, roughness: 0.18, envMapIntensity: 1.6 }), 14);
    for (let i = 0; i < 14; i++) { const t = (i + 0.3 + r() * 0.4) / 14; curve.getPointAt(t, pos); m.makeTranslation(pos.x + u((r() - 0.5) * 10), pos.y + u(4), pos.z + u(10)); bau.setMatrixAt(i, m); bau.setColorAt(i, new THREE.Color(i % 3 === 1 ? 0x9e1424 : 0xd4a14a)); }
    bau.receiveShadow = true; this.group.add(bau);
    const coneGeo = new THREE.LatheGeometry([[0, 0], [7, 2], [9, 9], [7.5, 17], [4, 23], [0, 26]].map(([a, b]) => new THREE.Vector2(u(a), u(b))), 12);
    const cp = coneGeo.getAttribute('position') as THREE.BufferAttribute;
    for (let i = 0; i < cp.count; i++) { const a = Math.atan2(cp.getZ(i), cp.getX(i)), k = 1 + 0.18 * Math.max(0, Math.sin(a * 6 + cp.getY(i) / S * 0.9)); cp.setX(i, cp.getX(i) * k); cp.setZ(i, cp.getZ(i) * k); }
    coneGeo.computeVertexNormals();
    const cones = new THREE.InstancedMesh(coneGeo, new THREE.MeshStandardMaterial({ color: 0x5a3720, roughness: 0.85 }), 9);
    for (let i = 0; i < 9; i++) { const t = (i + 0.5) / 9; curve.getPointAt(t, pos); e.set(Math.PI / 2 - 0.2, r() * 6, 0); q.setFromEuler(e); m.compose(pos.clone().add(new THREE.Vector3(0, u(2), u(8))), q, new THREE.Vector3(1, 1, 1)); cones.setMatrixAt(i, m); }
    cones.receiveShadow = true; this.group.add(cones);
    // warm fairy lights spiralling through the garland
    const nB = Math.floor(L / 16);
    this.bulbs = new THREE.InstancedMesh(new THREE.SphereGeometry(u(2.1), 8, 6), new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: true }), nB);
    for (let i = 0; i < nB; i++) {
      const t = (i + 0.5) / nB; curve.getPointAt(t, pos); const a = i * 1.9;
      m.makeTranslation(pos.x + u(Math.cos(a) * 11), pos.y + u(6 + Math.sin(a) * 8), pos.z + u(Math.sin(a) * 11 + 4)); this.bulbs.setMatrixAt(i, m);
      this.bulbPh.push(r() * 100); this.bulbCol.push(new THREE.Color(1.0, 0.74, 0.38));
      this.bulbs.setColorAt(i, this.bulbCol[i]);
    }
    this.group.add(this.bulbs);
  }

  update(clk: number, reduced: boolean) {
    const c = new THREE.Color();
    for (let i = 0; i < this.bulbPh.length; i++) {
      const tw = reduced ? 1 : 0.35 + 0.65 * noise1(clk * 0.9 + this.bulbPh[i], 23);
      this.bulbs.setColorAt(i, c.copy(this.bulbCol[i]).multiplyScalar(1.2 + 3.2 * tw));
    }
    this.bulbs.instanceColor!.needsUpdate = true;
  }
}

function mergeTwo(a: THREE.BufferGeometry, b: THREE.BufferGeometry) {
  const g = new THREE.BufferGeometry();
  for (const k of ['position', 'normal', 'uv']) {
    const A = a.getAttribute(k) as THREE.BufferAttribute, B = b.getAttribute(k) as THREE.BufferAttribute;
    const arr = new Float32Array(A.array.length + B.array.length); arr.set(A.array as Float32Array); arr.set(B.array as Float32Array, A.array.length);
    g.setAttribute(k, new THREE.BufferAttribute(arr, A.itemSize));
  }
  const ia = Array.from(a.index!.array), ib = Array.from(b.index!.array).map((v) => v + A_count(a));
  g.setIndex([...ia, ...ib]); return g;
}
const A_count = (g: THREE.BufferGeometry) => g.getAttribute('position').count;
