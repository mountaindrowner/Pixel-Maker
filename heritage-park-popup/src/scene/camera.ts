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
// spread 1  0–1 overhead cover · 1–5 pull back as it opens · 5–8 close-ups left → church → right
// turn 1    8.9–12.3 pull back to watch the page turn
// spread 2  12.6–16 close-ups: jewelry → thrift rack → bakery
// turn 2    16.8–19.9
// spread 3  20.4–23.3 close-ups: 550 Pizzeria → diners → LaFe
// finale    24.3–25.4 zoom out wide as the title scroll rises and unrolls; fireworks; gentle pull-back
const KEYS: [number, number, number, number, number, number, number][] = [
  [0.0, 0, 84, 1300, 0, 0, 0],
  [1.0, 0, 81, 1250, 0, 0, 0],
  [3.0, -4, 52, 980, 60, 90, 0],
  [4.9, -12, 26, 760, 140, 150, -230],
  [6.4, -2, 18, 690, 175, 130, -20],
  [7.8, 10, 19, 720, 150, 160, 220],
  [8.9, 4, 26, 1150, 120, 90, 0],
  [10.9, -6, 31, 1260, 110, 80, 0],
  [12.6, -12, 20, 740, 140, 150, -230],
  [14.2, 0, 17, 690, 150, 150, 0],
  [15.8, 12, 19, 740, 140, 160, 230],
  [16.8, 6, 27, 1150, 120, 90, 0],
  [18.6, 6, 31, 1260, 110, 80, 0],
  [20.4, -12, 18, 760, 140, 150, -240],
  [22.0, 0, 16, 700, 140, 170, 0],
  [23.3, 12, 18, 760, 140, 150, 240],
  [24.3, 6, 16, 1100, 240, 110, 100],
  [25.4, 0, 13, 1530, 345, 60, 0],
  [29.0, 3, 12, 1460, 335, 65, 0],
  [31.0, 2, 13, 1480, 340, 55, 0],
  [34.0, -2, 12.5, 1520, 330, 55, 0],
  [44.0, -5, 12.5, 1540, 328, 55, 0],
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
  // focus follows what the shot is looking at
  const focus = target.clone();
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
