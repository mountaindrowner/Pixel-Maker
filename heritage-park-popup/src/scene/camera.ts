// Cinematic camera rig. The book stays still; the camera moves through keyframed shots:
// push-in on the cover → crane + orbit reveal as the pages lift → hero frame → slow dolly with a
// sideways drift and a rack focus to the church → tilt up for the fireworks → gentle pull-back.
// Every channel is a smooth Hermite spline in t, plus layered handheld noise in clk.
import * as THREE from 'three';
import { S, lerp, clamp01, noise1, TURNS, CLOSE0, CLOSE1, TITLE_OPEN } from '../core/timeline';

const DEG = Math.PI / 180;
export const DESIGN_ASPECT = 1060 / 720;
export const VFOV = 30.4;

/** letterbox bar height in CSS px: clamp(34, 8vh, 84); render mode scales with the frame */
export function barHeight(cssH: number, render: boolean, cssW = cssH * 16 / 9) {
  if (cssW < cssH) { const b = Math.min(70, Math.max(28, cssH * 0.045)); return render ? b * (cssW / 1080) : b; } // portrait: thinner bars
  const b = Math.min(84, Math.max(34, cssH * 0.08));
  return render ? b * (cssH / 1080) : b;
}

export interface CamPose { pos: THREE.Vector3; target: THREE.Vector3; roll: number; fov: number; focus: THREE.Vector3 }

// shot keys: t (s), azimuth (deg, + = camera to the right), elevation (deg), distance (u), target y, target z, target x offset (u)
// Spread 1: overhead cover → pull back as it opens → close-ups left / church / right.
// Every page turn: pull back to watch the leaf turn, then glide left → centre → right across the new spread.
// The band gets a longer pass, then the camera rises as the book closes and tilts up as the scroll emerges.
type Key = [number, number, number, number, number, number, number];
const KEYS: Key[] = (() => {
  const k: Key[] = [
    [0.0, 0, 84, 1300, 0, 0, 0],
    [1.0, 0, 81, 1250, 0, 0, 0],
    [3.0, -4, 52, 980, 60, 90, 0],
    [4.9, -12, 26, 760, 140, 150, -230],
    [6.4, -2, 18, 690, 175, 130, -20],
    [7.8, 10, 19, 720, 150, 160, 220],
  ];
  TURNS.forEach(([a, b], n) => {
    const next = TURNS[n + 1]?.[0] ?? 0, last = n === TURNS.length - 1;
    k.push([a - 0.7, 6, 27, 1150, 120, 90, 0], [a + 1.3, -6, 31, 1260, 110, 80, 0]);
    k.push([b + 0.3, -12, 19, 740, 140, 150, -230]);
    if (!last) { k.push([(b + next) / 2, 0, 17, 690, 150, 150, 0], [next - 1.6, 12, 19, 740, 140, 160, 230]); }
    else {
      k.push([b + 3.0, -2, 15, 720, 160, 150, -60], [b + 6.0, 8, 15, 720, 160, 150, 140], [b + 9.0, 14, 18, 760, 150, 160, 240], [b + 11.8, 0, 16, 1200, 190, 70, 0]);
    }
  });
  k.push(
    [CLOSE0 + 1.2, 0, 26, 1350, 90, 30, 0],
    [CLOSE1 + 0.3, 0, 28, 1300, 60, 40, 0],
    [TITLE_OPEN, 0, 15, 1500, 275, 40, 0],
    [TITLE_OPEN + 3.5, 2, 15, 1450, 280, 40, 0],
    [TITLE_OPEN + 7, -2, 16, 1520, 275, 40, 0],
    [TITLE_OPEN + 20, -4, 16, 1540, 275, 40, 0],
  );
  return k;
})();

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
  // portrait (phones, vertical screens): frame the pop-up by width (≈ 960 u across in the wide shots) and
  // let the extra height hold the title scroll and the fireworks; landscape narrower than the design keeps all 1060 u
  if (aspectInner < 1) tanInner = Math.max(tanInner, (0.4 * 960 / 1060) / aspectInner);
  else if (aspectInner < DESIGN_ASPECT) tanInner *= DESIGN_ASPECT / aspectInner;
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
