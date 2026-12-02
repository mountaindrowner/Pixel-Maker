// Material factories (spec §6).
import * as THREE from 'three';
import type { AssetLoader } from '../core/assets';

export const shared = { time: { value: 0 } };

const GLSL_NOISE = /* glsl */ `
float hhash(float n){ return fract(sin(n * 12.9898) * 43758.5453); }
float vnoise1(float x){ float i = floor(x), f = fract(x); float u = f * f * (3.0 - 2.0 * f); return mix(hhash(i), hhash(i + 1.0), u); }
`;

export function tiled(src: THREE.Texture, repX: number, repY: number, offX = 0, offY = 0, channel = 0, aniso = 8) {
  const t = src.clone();
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(repX, repY); t.offset.set(offX, offY); t.channel = channel; t.anisotropy = aniso;
  t.needsUpdate = true;
  return t;
}

/** multiply a detail texture into the albedo (paper fibres / formation), sampled like the normal map */
function withDetail(m: THREE.MeshStandardMaterial, detail: THREE.Texture | null, extra?: (s: any) => void) {
  m.onBeforeCompile = (s) => {
    if (detail) {
      s.uniforms.detailMap = { value: detail };
      s.fragmentShader = s.fragmentShader
        .replace('#include <common>', '#include <common>\nuniform sampler2D detailMap;')
        .replace('#include <map_fragment>', '#include <map_fragment>\n#ifdef USE_NORMALMAP\n diffuseColor.rgb *= texture2D(detailMap, vNormalMapUv).rgb * 1.03;\n#endif');
    }
    extra?.(s);
  };
  m.customProgramCacheKey = () => (detail ? 'detail' : 'nodetail') + (extra ? '+x' : '');
  return m;
}

export interface PaperSet { normal: THREE.Texture; rough: THREE.Texture; detail: THREE.Texture }
export function paperSet(A: AssetLoader): PaperSet {
  const [n, r, d] = A.manifest.materials.paper;
  return { normal: A.get(n), rough: A.get(r), detail: A.get(d) };
}

/** pop-up piece front: die-cut art on cardstock, emissive lights with per-bulb twinkle */
export function pieceFront(A: AssetLoader, P: PaperSet, albedo: THREE.Texture, emissive: THREE.Texture | null, twinkle: THREE.Texture | null, wU: number, hU: number, seed: number) {
  const rx = wU / 360, ry = hU / 360, ox = (seed * 0.6180339) % 1, oy = (seed * 0.4142135) % 1;
  albedo.anisotropy = 8;
  const m = new THREE.MeshStandardMaterial({
    map: albedo, alphaTest: 0.5, roughness: 1, metalness: 0,
    normalMap: tiled(P.normal, rx, ry, ox, oy), normalScale: new THREE.Vector2(0.6, 0.6),
    roughnessMap: tiled(P.rough, rx, ry, ox, oy),
    emissive: new THREE.Color(emissive ? 0xffffff : 0x000000), emissiveMap: emissive, emissiveIntensity: 0,
    envMapIntensity: 0.12,
  });
  if (twinkle) { twinkle.magFilter = twinkle.minFilter = THREE.NearestFilter; twinkle.generateMipmaps = false; }
  const detail = tiled(P.detail, rx, ry, ox, oy);
  withDetail(m, detail, twinkle && emissive ? (s) => {
    s.uniforms.twinkleMap = { value: twinkle }; s.uniforms.uTime = shared.time;
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>\nuniform sampler2D twinkleMap; uniform float uTime;\n${GLSL_NOISE}`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
#ifdef USE_EMISSIVEMAP
  float tid = floor(texture2D(twinkleMap, vEmissiveMapUv).r * 255.0 + 0.5);
  float tw = tid < 0.5 ? 1.0 : 0.25 + 0.75 * vnoise1(uTime * 0.42 * 2.4 + tid * 7.31);
  totalEmissiveRadiance *= tw;
#endif`);
  } : undefined);
  m.customProgramCacheKey = () => 'piece' + (twinkle ? 'tw' : '');
  return m;
}

/** piece back: card-back print on uv1 (card units) + the same cardstock */
export function pieceBack(A: AssetLoader, P: PaperSet, seed: number) {
  const cb = A.get(A.manifest.cardBack);
  const map = tiled(cb, 1, 1, 0, 0, 1);
  map.colorSpace = THREE.SRGBColorSpace;
  const k = 184 / 360, ox = (seed * 0.37) % 1;
  const m = new THREE.MeshStandardMaterial({ map, roughness: 1, normalMap: tiled(P.normal, k, k, ox, 0, 1), normalScale: new THREE.Vector2(0.6, 0.6), roughnessMap: tiled(P.rough, k, k, ox, 0, 1), envMapIntensity: 0.12 });
  return withDetail(m, tiled(P.detail, k, k, ox, 0, 1));
}

export const cardEdge = () => new THREE.MeshStandardMaterial({ color: 0xf4eedf, roughness: 0.9, envMapIntensity: 0.12 });

/** printed page: one half of the spread with paper maps tiled at 360 u */
export function pageMaterial(A: AssetLoader, P: PaperSet, file?: string) {
  const map = A.get(file ?? A.manifest.pages); map.anisotropy = 8;
  const rx = 1000 / 360, ry = 640 / 360;
  const m = new THREE.MeshStandardMaterial({ map, roughness: 1, normalMap: tiled(P.normal, rx, ry, 0.13, 0.71), normalScale: new THREE.Vector2(0.55, 0.55), roughnessMap: tiled(P.rough, rx, ry, 0.13, 0.71), envMapIntensity: 0.12 });
  return withDetail(m, tiled(P.detail, rx, ry, 0.13, 0.71));
}

export function linenMaterial(A: AssetLoader, repX: number, repY: number) {
  const [al, nm] = A.manifest.materials.linen;
  return new THREE.MeshStandardMaterial({ map: tiled(A.get(al), repX, repY), normalMap: tiled(A.get(nm), repX, repY), normalScale: new THREE.Vector2(0.8, 0.8), roughness: 0.85, envMapIntensity: 0.3 });
}

export function pageEdgeMaterial(A: AssetLoader, repX: number) {
  return new THREE.MeshStandardMaterial({ map: tiled(A.get(A.manifest.materials.pageEdge), repX, 1), roughness: 0.9, envMapIntensity: 0.1 });
}

export function coverMaterial(A: AssetLoader) {
  const c = A.manifest.cover;
  const map = A.get(c.albedo); map.anisotropy = 8;
  return new THREE.MeshStandardMaterial({
    map, normalMap: A.get(c.normal), normalScale: new THREE.Vector2(1, 1),
    roughnessMap: A.get(c.roughness), roughness: 1, metalnessMap: A.get(c.foil), metalness: 1, envMapIntensity: 1.4,
  });
}

export function woodMaterial(A: AssetLoader, rep: number) {
  const [al, nm, rg] = A.manifest.materials.wood;
  return new THREE.MeshPhysicalMaterial({
    map: tiled(A.get(al), rep, rep, 0.21, 0.4, 0, 16), normalMap: tiled(A.get(nm), rep, rep, 0.21, 0.4, 0, 16), normalScale: new THREE.Vector2(0.9, 0.9),
    roughnessMap: tiled(A.get(rg), rep, rep, 0.21, 0.4, 0, 16), roughness: 1, clearcoat: 0.35, clearcoatRoughness: 0.35, envMapIntensity: 0.7,
  });
}

/** pillar wax with a fake subsurface glow near the flame (emissive gradient on the top 25 %) */
export function waxMaterial(A: AssetLoader, heightM: number, flick: { value: number }, glow = new THREE.Color(1.0, 0.6, 0.235)) {
  const [al, nm] = A.manifest.materials.wax;
  const m = new THREE.MeshPhysicalMaterial({ map: tiled(A.get(al), 2, 1.4), normalMap: tiled(A.get(nm), 2, 1.4), normalScale: new THREE.Vector2(0.7, 0.7), roughness: 0.55, sheen: 0.3, sheenColor: new THREE.Color(0xffe2b8), sheenRoughness: 0.5, envMapIntensity: 0.25 });
  m.onBeforeCompile = (s) => {
    s.uniforms.uFlick = flick; s.uniforms.uH = { value: heightM }; s.uniforms.uGlow = { value: glow };
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying float vH;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvH = position.y;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vH; uniform float uFlick; uniform float uH; uniform vec3 uGlow;')
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
  // the flame sits a few mm above the pool: keep its direct light from blowing the wax out
  reflectedLight.directDiffuse = min(reflectedLight.directDiffuse, vec3(0.55, 0.42, 0.3));
  reflectedLight.directSpecular = min(reflectedLight.directSpecular, vec3(0.25));`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
  float g = smoothstep(0.62, 1.0, vH / uH);
  totalEmissiveRadiance += uGlow * (g * g * 0.55 + g * 0.08) * uFlick;`);
  };
  return m;
}
