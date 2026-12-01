// Two pillar candles: wax lathe with an uneven melt pool, drips, wick, flipbook flame, glow,
// brass dish, and a shadow-casting point light that flickers deterministically in t (§7.1–7.2).
import * as THREE from 'three';
import type { AssetLoader } from '../core/assets';
import { S, flicker, noise1 } from '../core/timeline';
import { waxMaterial } from './materials';

const u = (v: number) => v * S;
export interface CandleDef { X: number; Y: number; h: number; d: number; k: number; seed: number }
export const CANDLES: CandleDef[] = [
  { X: -74, Y: 612, h: 178, d: 78, k: 1.0, seed: 3.1 },   // key, front-left
  { X: 1090, Y: 596, h: 146, d: 66, k: 0.85, seed: 8.7 }, // fill, front-right
];
/** candela per unit k - tuned against the §7.1 falloff target together with exposure */
export const CANDELA = 4.2;
/** decay value used as a flag for the candle falloff patched into three's lighting (see patchCandleFalloff) */
export const CANDLE_DECAY = 3.0;
export const FALLOFF_R = 660 * S; // spec §7.1: I ∝ 1 / (1 + (d/660 u)²)

/** Replace inverse-square falloff for the candle lights with the tuned target of spec §7.1
 *  (a flame plus its bounce reads like a small soft source, not a mathematical point). */
export function patchCandleFalloff() {
  const chunk = THREE.ShaderChunk.lights_pars_begin;
  if (chunk.includes('CANDLE_FALLOFF')) return;
  THREE.ShaderChunk.lights_pars_begin = chunk.replace(
    'float distanceFalloff = 1.0 / max( pow( lightDistance, decayExponent ), 0.01 );',
    `float distanceFalloff = 1.0 / max( pow( lightDistance, decayExponent ), 0.01 );
	if ( decayExponent > 2.5 ) { float kk = lightDistance / ${FALLOFF_R.toFixed(5)}; distanceFalloff = 1.0 / ( 1.0 + kk * kk ); } // CANDLE_FALLOFF`);
}

const FLAME_VS = /* glsl */ `
uniform float uSkew; uniform vec2 uScale; uniform float uShift;
varying vec2 vUv;
void main(){
  vUv = uv;
  vec3 p = position; p.y *= uScale.y; p.x *= uScale.x; p.x += uSkew * p.y + uShift;
  // cylindrical billboard: x follows the camera's right vector projected on the ground
  vec4 base = modelMatrix * vec4(0.0, 0.0, 0.0, 1.0);
  vec3 right = normalize(vec3(viewMatrix[0].x, 0.0, viewMatrix[2].x));
  vec3 wp = base.xyz + right * p.x + vec3(0.0, p.y, 0.0);
  gl_Position = projectionMatrix * viewMatrix * vec4(wp, 1.0);
}`;
const FLAME_FS = /* glsl */ `
uniform sampler2D map; uniform float uFrame; uniform float uGain;
varying vec2 vUv;
void main(){
  float f = floor(mod(uFrame, 64.0));
  vec2 cell = vec2(mod(f, 8.0), 7.0 - floor(f / 8.0));
  vec3 c = texture2D(map, (cell + vUv) / 8.0).rgb;
  gl_FragColor = vec4(c * uGain, 1.0);
}`;

export class Candle {
  group = new THREE.Group();
  light: THREE.PointLight;
  flame: THREE.Mesh; glow: THREE.Sprite; halo: THREE.Sprite;
  flick = { value: 1 }; f = 1;
  flameBase: THREE.Vector3; def: CandleDef; startFrame: number;
  constructor(A: AssetLoader, def: CandleDef, idx: number, shadowSize: number, castShadow: boolean) {
    this.def = def;
    const r = def.d / 2, H = def.h;
    this.group.position.set(u(def.X - 500), u(-14), u(def.Y - 320));
    // wax body: lathe profile with a rounded lip and a melt pool
    const prof = [[0, 0], [r - 1.5, 0], [r, 1.6], [r, H - 7], [r - 0.4, H - 3], [r - 1.8, H - 0.8], [r - 4.5, H - 0.3], [r - 7, H - 2.8], [r * 0.6, H - 5.6], [r * 0.25, H - 6.6], [0, H - 6.8]];
    const lathe = new THREE.LatheGeometry(prof.map(([x, y]) => new THREE.Vector2(u(x), u(y))), 72);
    const p = lathe.getAttribute('position') as THREE.BufferAttribute;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i) / S, z = p.getZ(i), ang = Math.atan2(z, x);
      if (y > H - 9) { const k = (y - (H - 9)) / 9, n = noise1((ang + Math.PI) * 3.2, def.seed) - 0.5; p.setY(i, u(y + n * 3.2 * k)); }
    }
    lathe.computeVertexNormals();
    const wax = waxMaterial(A, u(H), this.flick);
    const body = new THREE.Mesh(lathe, wax); body.receiveShadow = true; body.castShadow = false; // wax is translucent: no self-shadow cone
    this.group.add(body);
    // drips down the side
    const rr = mulberry(idx * 97 + 5);
    for (let k = 0; k < 6; k++) {
      const a = rr() * Math.PI * 2, len = 14 + rr() * 46, rad = 1.6 + rr() * 2.2;
      const dg = new THREE.CapsuleGeometry(u(rad), u(len), 4, 10); const dm = new THREE.Mesh(dg, wax);
      dm.position.set(Math.cos(a) * u(r - rad * 0.45), u(H - 4 - len / 2), Math.sin(a) * u(r - rad * 0.45)); dm.receiveShadow = true;
      this.group.add(dm);
    }
    // wick + ember
    const wc = new THREE.CatmullRomCurve3([new THREE.Vector3(0, u(H - 7), 0), new THREE.Vector3(u(0.4), u(H - 1), 0), new THREE.Vector3(u(1.6), u(H + 5), u(0.4))]);
    this.group.add(new THREE.Mesh(new THREE.TubeGeometry(wc, 8, u(0.75), 6), new THREE.MeshStandardMaterial({ color: 0x150c08, roughness: 0.95 })));
    const ember = new THREE.Mesh(new THREE.SphereGeometry(u(1.1), 8, 6), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.0, 0.35, 0.08).multiplyScalar(3), toneMapped: true }));
    ember.position.set(u(1.6), u(H + 5), u(0.4)); this.group.add(ember);
    // brass dish
    const brass = new THREE.MeshStandardMaterial({ color: 0xb4894a, metalness: 1, roughness: 0.32, envMapIntensity: 1.2 });
    const dish = new THREE.Mesh(new THREE.CylinderGeometry(u(r + 14), u(r + 17), u(3.2), 64), brass); dish.position.y = u(1.6 - 3.2); dish.receiveShadow = true; dish.castShadow = true;
    const lip = new THREE.Mesh(new THREE.TorusGeometry(u(r + 15.5), u(1.4), 8, 64), brass); lip.rotation.x = Math.PI / 2; lip.position.y = u(0.4);
    this.group.add(dish, lip); this.group.position.y += u(3.2 + 1.2); // dish rests on the velvet runner
    // flame (flipbook), glows
    this.flameBase = new THREE.Vector3(0, u(H - 3), 0);
    const fmat = new THREE.ShaderMaterial({ vertexShader: FLAME_VS, fragmentShader: FLAME_FS, uniforms: { map: { value: A.get(A.manifest.fx.flame) }, uFrame: { value: 0 }, uGain: { value: 2.2 }, uSkew: { value: 0 }, uScale: { value: new THREE.Vector2(1, 1) }, uShift: { value: 0 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, premultipliedAlpha: true });
    // the 256² flipbook cell puts the flame base at y≈222/256 → shift so the base sits at the origin
    this.flame = new THREE.Mesh(new THREE.PlaneGeometry(u(60), u(60)).translate(0, u(60 * (222 / 256 - 0.5)), 0), fmat);
    this.flame.position.copy(this.flameBase); this.flame.frustumCulled = false; this.flame.renderOrder = 10;
    this.group.add(this.flame);
    const glowTex = A.get(A.manifest.fx.glow);
    this.glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: new THREE.Color(1.0, 0.62, 0.3), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.2 }));
    this.glow.scale.set(u(220), u(220), 1); this.glow.position.copy(this.flameBase).add(new THREE.Vector3(0, u(22), 0)); this.glow.renderOrder = 11;
    this.halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: new THREE.Color(1.0, 0.85, 0.6), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.55 }));
    this.halo.scale.set(u(22), u(40), 1); this.halo.position.copy(this.flameBase).add(new THREE.Vector3(0, u(20), 0)); this.halo.renderOrder = 12;
    this.group.add(this.glow, this.halo);
    // the light: flame centre ≈ 30 u above the top
    this.light = new THREE.PointLight(0xff9b45, CANDELA * def.k, 0, CANDLE_DECAY);
    this.light.position.set(0, u(H + 27), 0);
    this.light.castShadow = castShadow;
    if (castShadow) {
      this.light.shadow.mapSize.set(shadowSize, shadowSize);
      this.light.shadow.camera.near = 0.004; this.light.shadow.camera.far = 3;
      this.light.shadow.bias = -0.0004; this.light.shadow.normalBias = 0.00025; this.light.shadow.radius = 4;
    }
    this.group.add(this.light);
    this.startFrame = Math.floor(mulberry(idx * 31 + 7)() * 64);
  }
  update(clk: number, reduced: boolean) {
    const s = this.def.seed;
    const f = reduced ? 1 : flicker(clk, s); this.f = f; this.flick.value = f;
    this.light.intensity = CANDELA * this.def.k * f;
    const jx = reduced ? 0 : (noise1(clk * 4.1, s + 9) - 0.5) * 3, jz = reduced ? 0 : (noise1(clk * 4.1, s + 19) - 0.5) * 3;
    this.light.position.set(u(jx), u(this.def.h + 27), u(jz));
    const m = this.flame.material as THREE.ShaderMaterial;
    m.uniforms.uFrame.value = this.startFrame + clk * 24;
    m.uniforms.uScale.value.set(1.05 - 0.12 * f, 0.8 + 0.34 * f);
    m.uniforms.uSkew.value = reduced ? 0 : Math.tan(((noise1(clk * 2.7, s + 2) - 0.5) * 16 * Math.PI) / 180);
    m.uniforms.uShift.value = reduced ? 0 : u((noise1(clk * 4.1, s + 9) - 0.5) * 2.4);
    (this.glow.material as THREE.SpriteMaterial).opacity = 0.09 * f * this.def.k + 0.02;
    (this.halo.material as THREE.SpriteMaterial).opacity = 0.12 + 0.12 * f;
  }
  flameWorld(out = new THREE.Vector3()) { return this.group.localToWorld(out.set(0, u(this.def.h + 24), 0)); }
}

function mulberry(a: number) { return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
