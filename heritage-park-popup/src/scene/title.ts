// The title scroll: once the book is open it rises from behind the night sky, moves forward above the
// scene and unrolls from the middle out between two crimson rollers, then a shimmer runs across the foil.
import * as THREE from 'three';
import type { AssetLoader, Outline } from '../core/assets';
import { S, clamp01, ease, TITLE_RISE, TITLE_UNROLL, TITLE_OPEN, TITLE_SHIMMER } from '../core/timeline';
import { buildHalfGeometry } from './pieces';
import { paperSet, tiled } from './materials';

const u = (v: number) => v * S;
const easeOutBack = (p: number, s = 1.25) => 1 + (s + 1) * (p - 1) ** 3 + s * (p - 1) ** 2;

export class TitleScroll {
  group = new THREE.Group();
  private card = new THREE.Group();
  private rollers: THREE.Group[] = [];
  private U = { reveal: { value: 0 }, sweep: { value: -1 }, sweepAmp: { value: 0 } };
  constructor(A: AssetLoader) {
    const m = (A.manifest as any).title as { albedo: string; foil: string; outline: string; wR: number; h: number };
    const ol = A.outlines.get('title') as Outline, P = paperSet(A);
    const albedo = A.get(m.albedo), foil = A.get(m.foil); albedo.anisotropy = 8;
    const clip = (mat: THREE.Material, shimmer: boolean) => {
      mat.onBeforeCompile = (s) => {
        s.uniforms.uReveal = this.U.reveal; s.uniforms.uSweep = this.U.sweep; s.uniforms.uSweepAmp = this.U.sweepAmp;
        s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying float vLX;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvLX = position.x;');
        s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vLX; uniform float uReveal; uniform float uSweep; uniform float uSweepAmp;')
          .replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\n if (abs(vLX) > uReveal) discard;');
        if (shimmer) s.fragmentShader = s.fragmentShader
          .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\n roughnessFactor = mix(roughnessFactor, 0.26, metalnessFactor);')
          .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
 float band = exp(-pow((vLX - uSweep) / ${u(26).toFixed(5)}, 2.0));
 float lettering = texture2D(metalnessMap, vMetalnessMapUv).b;
 totalEmissiveRadiance += vec3(1.0, 0.82, 0.5) * lettering * band * uSweepAmp;
 totalEmissiveRadiance += diffuseColor.rgb * lettering * 0.55; // lettering glows softly so it reads from the back row`);
      };
      mat.customProgramCacheKey = () => 'titleclip' + (shimmer ? 's' : '');
    };
    const front = new THREE.MeshStandardMaterial({ map: albedo, alphaTest: 0.5, metalnessMap: foil, metalness: 0.62, roughness: 0.82, normalMap: tiled(P.normal, 860 / 360, 240 / 360, 0.4, 0.2), normalScale: new THREE.Vector2(0.45, 0.45), envMapIntensity: 0.9 });
    clip(front, true);
    const back = new THREE.MeshStandardMaterial({ color: 0x5a0d18, roughness: 0.85 }); clip(back, false);
    const edge = new THREE.MeshStandardMaterial({ color: 0xf4eedf, roughness: 0.9 }); clip(edge, false);
    // one continuous sheet (no fold down the middle, unlike the V-fold pieces): front and back faces,
    // die-cut by the art's alpha
    const W = 2 * m.wR, H = m.h;
    const mk = (mat: THREE.Material, z: number, flip: boolean) => {
      const g = new THREE.PlaneGeometry(u(W), u(H), 1, 1);
      if (flip) g.rotateY(Math.PI);
      g.translate(0, u(H / 2), u(z));
      const mesh = new THREE.Mesh(g, mat); mesh.castShadow = mesh.receiveShadow = true;
      mesh.customDistanceMaterial = new THREE.MeshDistanceMaterial({ map: albedo, alphaTest: 0.5 });
      mesh.customDepthMaterial = new THREE.MeshDepthMaterial({ map: albedo, alphaTest: 0.5, depthPacking: THREE.RGBADepthPacking });
      this.card.add(mesh); return mesh;
    };
    mk(front, 0.5, false);
    back.map = albedo; back.alphaTest = 0.5; back.color.set(0x7a1424);
    mk(back, -0.5, true);
    void edge; void ol; void buildHalfGeometry;
    // crimson rollers with gold end caps
    const velvet = new THREE.MeshPhysicalMaterial({ color: 0x7a1222, roughness: 0.6, sheen: 1, sheenColor: new THREE.Color(0xff7a86), sheenRoughness: 0.4, envMapIntensity: 0.4 });
    const gold = new THREE.MeshStandardMaterial({ color: 0xd4a14a, metalness: 1, roughness: 0.3, envMapIntensity: 1.4 });
    for (let k = 0; k < 2; k++) {
      const g = new THREE.Group();
      const body = new THREE.Mesh(new THREE.CylinderGeometry(u(13), u(13), u(244), 40), velvet); body.castShadow = body.receiveShadow = true;
      g.add(body);
      for (const sy of [-1, 1]) {
        const cap = new THREE.Mesh(new THREE.CylinderGeometry(u(15), u(15), u(6), 40), gold); cap.position.y = sy * u(125); cap.castShadow = true;
        const knob = new THREE.Mesh(new THREE.SphereGeometry(u(8), 24, 16), gold); knob.position.y = sy * u(136); knob.castShadow = true;
        g.add(cap, knob);
      }
      g.position.y = u(120);
      this.rollers.push(g); this.group.add(g);
    }
    this.group.add(this.card);
    this.group.visible = false;
  }
  update(t: number, started: boolean) {
    const on = started && t >= TITLE_RISE;
    this.group.visible = on;
    if (!on) return;
    const pr = clamp01((t - TITLE_RISE) / (TITLE_UNROLL - TITLE_RISE));
    // emerges from inside the closed book (the cover hides it until it clears), rises and comes forward
    const y = -236 + (205 + 236) * easeOutBack(pr, 1.1), zf = clamp01((pr - 0.45) / 0.55);
    this.group.position.set(u(254), u(y), u(-10 + 90 * zf * zf * (3 - 2 * zf)));
    this.group.rotation.x = -0.13 * zf;
    const po = ease(clamp01((t - TITLE_UNROLL) / (TITLE_OPEN - TITLE_UNROLL)));
    const half = 16 + (430 - 16) * po;
    this.U.reveal.value = u(half);
    this.rollers.forEach((r, k) => { r.position.x = (k ? 1 : -1) * u(half + 9); r.position.z = u(9); r.rotation.y = (k ? -1 : 1) * po * 9; });
    const ps = clamp01((t - TITLE_SHIMMER) / 1.3);
    this.U.sweep.value = u(-470 + 940 * ps); this.U.sweepAmp.value = ps > 0 && ps < 1 ? Math.sin(Math.PI * ps) * 2.2 : 0;
  }
}
