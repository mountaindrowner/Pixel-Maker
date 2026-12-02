// Cinematic camera rig. The book stays still; the camera moves through keyframed shots:
// push-in on the cover → crane + orbit reveal as the pages lift → hero frame → slow dolly with a
// sideways drift and a rack focus to the church → tilt up for the fireworks → gentle pull-back.
// Every channel is a smooth Hermite spline in t, plus layered handheld noise in clk.
import * as THREE from 'three';
import { S, lerp, clamp01, noise1 } from '../core/timeline';

const DEG = Math.PI / 180;
export const DESIGN_ASPECT = 1060 / 720;
export const VFOV = 30.4;

/** letterbox bar height in CSS px: clamp(34, 8vh, 84); render mode scales with the frame */
export function barHeight(cssH: number, render: boolean) {
  const b = Math.min(84, Math.max(34, cssH * 0.08));
  return render ? b * (cssH / 1080) : b;
}

export interface CamPose { pos: THREE.Vector3; target: THREE.Vector3; roll: number; fov: number; focus: THREE.Vector3 }

// shot keys: t (s), azimuth (deg, + = camera to the right), elevation (deg), distance (u), target y, target z, target x offset (u)
// 0–1 s   straight down over the closed cover
// 1–5 s   pulls back and up as the cover opens, staying close
// 5–8 s   close-ups gliding across the pop-up: the tree and Hot Cocoa → the church → the gazebo and market
// 8–9.7 s zooms out wide; the title scroll rises behind the sky and unrolls above the scene
// then a slow drift, a lift for the fireworks and a gentle pull-back
const KEYS: [number, number, number, number, number, number, number][] = [
  [0.0, 0, 84, 1300, 0, 0, 0],
  [1.0, 0, 81, 1250, 0, 0, 0],
  [3.0, -4, 52, 980, 60, 90, 0],
  [4.9, -12, 26, 760, 140, 150, -230],
  [6.4, -2, 18, 690, 175, 130, -20],
  [7.8, 10, 19, 720, 150, 160, 220],
  [8.7, 6, 16, 1080, 250, 110, 110],
  [9.7, 0, 13, 1530, 345, 60, 0],
  [13.0, 3, 12, 1460, 325, 65, 0],
  [18.0, 5, 12, 1400, 320, 65, 0],
  [20.2, 2, 13, 1480, 335, 55, 0],
  [24.0, -2, 12.5, 1520, 325, 55, 0],
  [34.0, -5, 12.5, 1540, 323, 55, 0],
];

/** Catmull-Rom tangents on non-uniform keys, cubic Hermite between them */
function spline(t: number, ch: number) {
  const n = KEYS.length;
  if (t <= KEYS[0][0]) return KEYS[0][ch];
  if (t >= KEYS[n - 1][0]) return KEYS[n - 1][ch];
  let i = 0; while (KEYS[i + 1][0] < t) i++;
  const k0 = KEYS[Math.max(0, i - 1)], k1 = KEYS[i], k2 = KEYS[i + 1], k3 = KEYS[Math.min(n - 1, i + 2)];
  const h = k2[0] - k1[0], u = (t - k1[0]) / h;
  const m1 = i === 0 ? 0 : ((k2[ch] - k0[ch]) / (k2[0] - k0[0])) * h;
  const m2 = i + 2 >= n ? 0 : ((k3[ch] - k1[ch]) / (k3[0] - k1[0])) * h;
  const u2 = u * u, u3 = u2 * u;
  return (2 * u3 - 3 * u2 + 1) * k1[ch] + (u3 - 2 * u2 + u) * m1 + (-2 * u3 + 3 * u2) * k2[ch] + (u3 - u2) * m2;
}
const sm = (a: number, b: number, x: number) => { const t = clamp01((x - a) / (b - a)); return t * t * (3 - 2 * t); };

export function cameraPose(t: number, open: number, clk: number, reduced: boolean, aspectInner: number, fullOverInner: number): CamPose {
  // handheld: two incommensurate noise layers, very small
  const hh = reduced ? 0 : 1;
  const az = (spline(t, 1) + hh * (noise1(clk * 0.23, 11) - 0.5) * 1.1) * DEG;
  const el = (spline(t, 2) + hh * (0.6 * Math.sin(clk * 0.3) + (noise1(clk * 0.37, 5) - 0.5) * 0.6)) * DEG;
  const dist = spline(t, 3) * S;
  const target = new THREE.Vector3((254 * (1 - open) + spline(t, 6)) * S, spline(t, 4) * S, spline(t, 5) * S);
  const pos = new THREE.Vector3(
    target.x + Math.sin(az) * Math.cos(el) * dist,
    target.y + Math.sin(el) * dist,
    target.z + Math.cos(az) * Math.cos(el) * dist,
  );
  const roll = hh * (0.45 * Math.sin(clk * 0.21) + (noise1(clk * 0.5, 17) - 0.5) * 0.3) * DEG;
  // focus follows what the shot is looking at; a rack focus to the church mid-hold and back
  const churchP = new THREE.Vector3(0, 210 * S, 70 * S);
  const focus = target.clone().lerp(churchP, sm(13.2, 14.2, t) * (1 - sm(16.0, 17.0, t)));
  // vertical fov of the region between the letterbox bars; narrow screens are framed by width
  let tanInner = Math.tan((VFOV / 2) * DEG);
  if (aspectInner < DESIGN_ASPECT) tanInner *= DESIGN_ASPECT / aspectInner;
  const fov = (2 * Math.atan(tanInner * fullOverInner)) / DEG;
  return { pos, target, roll, fov, focus };
}

export function applyPose(camera: THREE.PerspectiveCamera, p: CamPose) {
  camera.position.copy(p.pos);
  camera.up.set(0, 1, 0);
  camera.lookAt(p.target);
  camera.rotateZ(p.roll);
  if (Math.abs(camera.fov - p.fov) > 1e-6) { camera.fov = p.fov; camera.updateProjectionMatrix(); }
}
void lerp;
