// Post stack (spec §7.5): AO → depth of field → bloom → ACES tone mapping → vignette → flare/letterbox.
// Film grain is off by request (uniform kept at 0 so it can be brought back).
import * as THREE from 'three';
import { EffectComposer, RenderPass, EffectPass, DepthOfFieldEffect, BloomEffect, ToneMappingEffect, ToneMappingMode, VignetteEffect, Effect, BlendFunction, ChromaticAberrationEffect } from 'postprocessing';
import { N8AOPostPass } from 'n8ao';
import { S } from '../core/timeline';

const FINISH = /* glsl */ `
uniform float bar; uniform float flare; uniform float seed; uniform float grain;
float h21(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32 + seed); return fract(p.x * p.y); }
void mainImage(const in vec4 inputColor, const in vec2 uv, out vec4 outputColor){
  vec3 c = inputColor.rgb * vec3(0.95, 0.98, 1.07); // a touch of white balance toward neutral
  vec2 d = (uv - vec2(0.5, 0.48)) / vec2(0.40, 0.36);
  c += vec3(1.0, 0.8, 0.5) * flare * exp(-dot(d, d) * 3.2) * 0.32;
  float n = h21(floor(uv * resolution) + seed * 7.13) + h21(floor(uv * resolution * 0.5) + seed * 3.1) - 1.0;
  c += n * grain * (0.25 + 0.75 * sqrt(max(c, 0.0)));
  float y = uv.y * resolution.y;
  if (y < bar || y > resolution.y - bar) c = vec3(0.0);
  outputColor = vec4(max(c, 0.0), inputColor.a);
}`;

export class FinishEffect extends Effect {
  constructor() {
    super('FinishEffect', FINISH, { blendFunction: BlendFunction.SET, uniforms: new Map<string, THREE.Uniform>([['bar', new THREE.Uniform(0)], ['flare', new THREE.Uniform(0)], ['seed', new THREE.Uniform(0)], ['grain', new THREE.Uniform(0)]]) });
  }
  set(bar: number, flare: number, seed: number) { this.uniforms.get('bar')!.value = bar; this.uniforms.get('flare')!.value = flare; this.uniforms.get('seed')!.value = seed % 997; }
}

export interface PostOptions { dof: boolean; dofScale: number; ao: boolean; aoHalf: boolean; aoSamples: number; msaa: number }

export class Post {
  composer: EffectComposer; dof?: DepthOfFieldEffect; bloom: BloomEffect; finish: FinishEffect; ao?: any;
  focus = new THREE.Vector3(0, 60 * S, 218 * S);
  constructor(renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.PerspectiveCamera, o: PostOptions) {
    this.composer = new EffectComposer(renderer, { frameBufferType: THREE.HalfFloatType, multisampling: o.msaa });
    this.composer.addPass(new RenderPass(scene, camera));
    const size = renderer.getSize(new THREE.Vector2());
    if (o.ao) {
      const ao = new N8AOPostPass(scene, camera, size.x, size.y);
      ao.configuration.aoRadius = 0.012; ao.configuration.distanceFalloff = 0.0025; ao.configuration.intensity = 2.2;
      ao.configuration.color = new THREE.Color(0x0a0503); ao.configuration.halfRes = o.aoHalf; ao.configuration.aoSamples = o.aoSamples; ao.configuration.denoiseSamples = 6; ao.configuration.denoiseRadius = 8;
      ao.configuration.gammaCorrection = false;
      this.ao = ao; this.composer.addPass(ao);
    }
    if (o.dof) {
      this.dof = new DepthOfFieldEffect(camera, { worldFocusDistance: 0.7, worldFocusRange: 0.2, bokehScale: 3.2, resolutionScale: o.dofScale });
      this.dof.target = this.focus;
      this.composer.addPass(new EffectPass(camera, this.dof));
    }
    this.bloom = new BloomEffect({ luminanceThreshold: 0.85, luminanceSmoothing: 0.12, intensity: 0.9, radius: 0.6, mipmapBlur: true });
    const tone = new ToneMappingEffect({ mode: ToneMappingMode.ACES_FILMIC });
    const vig = new VignetteEffect({ offset: 0.45, darkness: 0.72 });
    this.finish = new FinishEffect();
    // a hint of lens fringing toward the frame edges (cinema glass)
    const ca = new ChromaticAberrationEffect({ offset: new THREE.Vector2(0.0007, 0.0004), radialModulation: true, modulationOffset: 0.35 });
    this.composer.addPass(new EffectPass(camera, this.bloom, tone, vig, this.finish));
    this.composer.addPass(new EffectPass(camera, ca));
  }
  setSize(w: number, h: number) { this.composer.setSize(w, h, false); }
  render(dt: number) { this.composer.render(dt); }
}
