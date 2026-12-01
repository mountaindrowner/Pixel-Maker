// Camera orbit (spec §4.2): the book stays still, the camera drops from 50° to 13° above the table.
import * as THREE from 'three';
import { S, lerp } from '../core/timeline';

const DEG = Math.PI / 180;
export const DESIGN_ASPECT = 1060 / 720;
export const VFOV = 30.4;

/** letterbox bar height in CSS px: clamp(34, 8vh, 84); render mode scales with the frame */
export function barHeight(cssH: number, render: boolean) {
  const b = Math.min(84, Math.max(34, cssH * 0.08));
  return render ? b * (cssH / 1080) : b;
}

export interface CamPose { pos: THREE.Vector3; target: THREE.Vector3; roll: number; fov: number }

export function cameraPose(open: number, cam: number, clk: number, reduced: boolean, aspectInner: number, fullOverInner: number): CamPose {
  const sway = reduced ? 0 : 0.7 * Math.sin(clk * 0.3);
  const el = (lerp(50, 13, cam) + sway) * DEG;
  const dist = lerp(1440, 1390, cam) * S;
  const target = new THREE.Vector3(254 * (1 - open) * S, lerp(0, 165, cam) * S, lerp(10, 50, cam) * S);
  const pos = new THREE.Vector3(target.x, target.y + Math.sin(el) * dist, target.z + Math.cos(el) * dist);
  const roll = reduced ? 0 : 0.5 * Math.sin(clk * 0.21) * DEG;
  // vertical fov of the region between the letterbox bars; narrow screens are framed by width
  let tanInner = Math.tan((VFOV / 2) * DEG);
  if (aspectInner < DESIGN_ASPECT) tanInner *= DESIGN_ASPECT / aspectInner;
  const fov = (2 * Math.atan(tanInner * fullOverInner)) / DEG;
  return { pos, target, roll, fov };
}

export function applyPose(camera: THREE.PerspectiveCamera, p: CamPose) {
  camera.position.copy(p.pos);
  camera.up.set(0, 1, 0);
  camera.lookAt(p.target);
  camera.rotateZ(p.roll);
  if (Math.abs(camera.fov - p.fov) > 1e-6) { camera.fov = p.fov; camera.updateProjectionMatrix(); }
}
