// Particles (spec §7.6) as closed-form functions of t, so live playback and frame export match exactly.
import * as THREE from 'three';
import { S, SPARKLE_T, FIREWORK_T, TITLE_OPEN, rng, lerp } from '../core/timeline';
import { sA, cA } from '../core/fold';

const VS = /* glsl */ `
attribute vec3 color; attribute float size; attribute float alpha;
uniform float uPx;
varying vec3 vColor; varying float vAlpha;
void main(){
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * mv;
  gl_PointSize = max(1.0, size * uPx / -mv.z);
  vColor = color; vAlpha = alpha;
}`;
const FS = /* glsl */ `
uniform sampler2D map; varying vec3 vColor; varying float vAlpha;
void main(){
  float a = texture2D(map, gl_PointCoord).a * vAlpha;
  if (a < 0.002) discard;
  gl_FragColor = vec4(vColor * a, 1.0);
}`;

class PointSet {
  geo = new THREE.BufferGeometry(); pts: THREE.Points; n: number;
  pos: Float32Array; col: Float32Array; size: Float32Array; alpha: Float32Array;
  constructor(n: number, map: THREE.Texture, uPx: { value: number }) {
    this.n = n; this.pos = new Float32Array(n * 3); this.col = new Float32Array(n * 3); this.size = new Float32Array(n); this.alpha = new Float32Array(n);
    this.geo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage));
    this.geo.setAttribute('color', new THREE.BufferAttribute(this.col, 3).setUsage(THREE.DynamicDrawUsage));
    this.geo.setAttribute('size', new THREE.BufferAttribute(this.size, 1).setUsage(THREE.DynamicDrawUsage));
    this.geo.setAttribute('alpha', new THREE.BufferAttribute(this.alpha, 1).setUsage(THREE.DynamicDrawUsage));
    const mat = new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: FS, uniforms: { map: { value: map }, uPx }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, premultipliedAlpha: true });
    this.pts = new THREE.Points(this.geo, mat); this.pts.frustumCulled = false; this.pts.renderOrder = 20;
  }
  set(i: number, x: number, y: number, z: number, c: THREE.Color, size: number, a: number) {
    this.pos[i * 3] = x * S; this.pos[i * 3 + 1] = y * S; this.pos[i * 3 + 2] = z * S;
    this.col[i * 3] = c.r; this.col[i * 3 + 1] = c.g; this.col[i * 3 + 2] = c.b; this.size[i] = size * S; this.alpha[i] = a;
  }
  flush() { for (const k of ['position', 'color', 'size', 'alpha']) (this.geo.getAttribute(k) as THREE.BufferAttribute).needsUpdate = true; }
}

/** position along one axis under linear drag k and constant acceleration g */
const ballistic = (v0: number, g: number, k: number, t: number) => { const e = 1 - Math.exp(-k * t); return (v0 * e) / k + (g / k) * (t - e / k); };

interface Spark { vx: number; vy: number; vz: number; life: number; s: number }
interface FwPart { vx: number; vy: number; life: number; s: number }

export class Particles {
  group = new THREE.Group();
  uPx = { value: 800 };
  sparkle: PointSet; fireworks: PointSet; flashes: PointSet; motes: PointSet;
  private sparks: Spark[] = []; private fw: { x: number; y: number; t0: number; col: THREE.Color; parts: FwPart[] }[] = [];
  private moteDef: { x: number; y: number; z: number; ph: number; ax: number; ay: number; az: number; s: number; big: boolean }[] = [];
  private gold = new THREE.Color(1.0, 0.84, 0.51).multiplyScalar(2.2);
  constructor(sparkleTex: THREE.Texture, glowTex: THREE.Texture, moteCount = 70) {
    const r = rng(4851);
    for (let i = 0; i < 180; i++) {
      const a = (r() - 0.5) * 2.2, v = 60 + r() * 240;
      this.sparks.push({ vx: Math.sin(a) * v, vy: Math.cos(a) * v + 40, vz: (r() - 0.35) * 60, life: 1.6 + r() * 1.8, s: 3 + r() * 6 });
    }
    const cols = [[255, 214, 130], [255, 110, 110], [140, 255, 170], [255, 250, 235], [255, 214, 130]];
    const fx = [0.3, 0.68, 0.5, 0.2, 0.8];
    FIREWORK_T.forEach((t0, i) => {
      const parts: FwPart[] = [];
      for (let j = 0; j < 80; j++) { const a = (j / 80) * Math.PI * 2 + r() * 0.05, v = 55 + r() * 55; parts.push({ vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 1.4 + r() * 0.8, s: 4 + r() * 4 }); }
      const x = lerp(-300, 300, fx[i]), y = 380 * (1 - (0.24 + 0.1 * (i % 2)));
      this.fw.push({ x, y, t0, col: new THREE.Color(cols[i][0] / 255, cols[i][1] / 255, cols[i][2] / 255).multiplyScalar(1.7), parts });
    });
    for (let i = 0; i < moteCount; i++) {
      const big = false;
      this.moteDef.push({ x: lerp(-820, 820, r()), y: lerp(10, 560, r()), z: big ? lerp(500, 900, r()) : lerp(-260, 560, r()), ph: r() * 100, ax: 20 + r() * 40, ay: 10 + r() * 30, az: 20 + r() * 40, s: big ? 6 + r() * 4 : 1.1 + r() * 1.6, big });
    }
    this.sparkle = new PointSet(180, sparkleTex, this.uPx);
    this.fireworks = new PointSet(FIREWORK_T.length * 80, glowTex, this.uPx);
    this.flashes = new PointSet(FIREWORK_T.length, glowTex, this.uPx);
    this.motes = new PointSet(moteCount, glowTex, this.uPx);
    this.group.add(this.sparkle.pts, this.fireworks.pts, this.flashes.pts, this.motes.pts);
  }
  /** surface z (u) of the open sky backdrop at x (its V-fold wings come forward) */
  private skyZ(x: number) { return 40 + (Math.abs(x) * cA) / sA; }

  update(t: number, clk: number, started: boolean, key: { pos: THREE.Vector3; f: number }, reduced: boolean) {
    // sparkle burst from the gutter at the crease mid-height
    // two gold bursts: from the gutter as the pages lock (4.85 s), from the title scroll as it opens
    this.sparks.forEach((p, i) => {
      const second = i >= 90, T0 = second ? TITLE_OPEN : SPARKLE_T, O = second ? { x: 0, y: 540, z: 110 } : { x: 0, y: 96, z: 300 };
      const dt = t - T0, k = second ? 1.4 : 1;
      if (!started || dt < 0 || dt > p.life) { this.sparkle.set(i, 0, -999, 0, this.gold, 0, 0); return; }
      const a = 1 - dt / p.life;
      this.sparkle.set(i, O.x + ballistic(p.vx * k * (second ? 1.6 : 1), 0, 1.2, dt), O.y + ballistic(p.vy * k, 30, 1.2, dt), O.z + ballistic(p.vz, 0, 1.2, dt), this.gold, p.s * 2.2 * (0.6 + a * 0.6), a);
    });
    this.sparkle.flush();
    // fireworks over the sky piece, lying on (just in front of) its surface
    let n = 0;
    this.fw.forEach((b, bi) => {
      const dt = t - b.t0;
      const on = started && dt >= 0 && dt < 2.3;
      this.flashes.set(bi, b.x, b.y, this.skyZ(b.x) + 16, b.col, 26, on ? Math.max(0, 1 - dt / 0.2) * 0.55 : 0);
      for (const p of b.parts) {
        if (!on || dt > p.life) { this.fireworks.set(n++, 0, -999, 0, b.col, 0, 0); continue; }
        const a = 1 - dt / p.life, x = b.x + ballistic(p.vx, 0, 1.2, dt), y = b.y + ballistic(p.vy, -70, 1.2, dt);
        const tw = 0.75 + 0.25 * Math.sin(dt * 40 + p.vx);
        // keep the burst printed inside the sky's arch (top edge: 12 u margin + parabola)
        const lx = Math.abs(x) / sA, top = 380 - (12 + (lx / 380) ** 2 * 116) - 8, clip = Math.max(0, Math.min(1, (top - y) / 10));
        this.fireworks.set(n++, x, y, this.skyZ(x) + 12, b.col, p.s * 1.3 * (0.6 + a * 0.6), Math.min(1, a * 1.3) * tw * clip);
      }
    });
    this.fireworks.flush(); this.flashes.flush();
    // dust motes drifting through the candlelight
    const warm = new THREE.Color(1.0, 0.84, 0.51), tmp = new THREE.Color();
    this.moteDef.forEach((m, i) => {
      const c = reduced ? 0 : clk;
      const x = m.x + Math.sin(c * 0.11 + m.ph) * m.ax, y = m.y + Math.sin(c * 0.07 + m.ph * 1.3) * m.ay + ((c * 3 + m.ph * 10) % 80) - 40, z = m.z + Math.cos(c * 0.09 + m.ph) * m.az;
      const dx = x * S - key.pos.x, dy = y * S - key.pos.y, dz = z * S - key.pos.z, d = Math.sqrt(dx * dx + dy * dy + dz * dz) / S;
      const lit = Math.max(0, 1 - d / 700) * key.f;
      const a = m.big ? 0.02 * key.f : (0.12 + 0.6 * lit) * (0.6 + 0.4 * Math.sin(c * 1.3 + m.ph));
      this.motes.set(i, x, y, z, tmp.copy(warm).multiplyScalar(1.4), m.s, a);
    });
    this.motes.flush();
  }
}
