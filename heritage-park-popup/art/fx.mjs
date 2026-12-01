// Effects sprites (spec §5.6): flame flipbook, soft glow, sparkle star, bokeh background plate.
import { mk, rng, vn, fbm, cl, lerp, imageDataCanvas } from './lib.mjs';

/* candle flame loop: 8×8 frames of 256², RGB on black (played additively, premultiplied) */
export function flameFlipbook() {
  const F = 256, G = 8, N = F * G, frames = G * G;
  return imageDataCanvas(N, N, (D) => {
    for (let fi = 0; fi < frames; fi++) {
      const ph = fi / frames * Math.PI * 2, fx0 = (fi % G) * F, fy0 = Math.floor(fi / G) * F;
      // loopable sway: integer harmonics of the loop
      const sway = 0.045 * Math.sin(ph) + 0.025 * Math.sin(2 * ph + 1.3) + 0.012 * Math.sin(5 * ph + 0.4);
      const stretch = 1 + 0.05 * Math.sin(3 * ph + 0.7) + 0.03 * Math.sin(7 * ph);
      for (let y = 0; y < F; y++) for (let x = 0; x < F; x++) {
        // flame space: base of the flame at v=0 (y≈222), tip at v=1 (y≈30)
        const v = (222 - y) / (192 * stretch), u0 = (x - 128) / 128;
        const bend = sway * Math.max(0, v) ** 2 * 3;
        const n = vn(x / 22, y / 22 + fi * 0.9 * 0, 0, 3) * 0; void n;
        // boundary ripple scrolling upward, periodic over the loop
        const rip = (vn(u0 * 3 + 7, v * 4 - fi / frames * 8, 0, 5) - 0.5) * 0.06 * Math.max(0, v);
        const u = u0 - bend - rip;
        // teardrop half-width profile
        const wv = v < 0 ? 0 : v > 1 ? 0 : 0.23 * Math.sin(Math.PI * Math.pow(v, 0.6)) * Math.pow(1 - v, 0.3) + (v < 0.12 ? 0.02 * (1 - v / 0.12) : 0);
        const below = v < 0 ? Math.max(0, 1 + v * 9) : 1;
        const d = wv > 0 ? Math.abs(u) / wv : 9;
        const body = cl(1.25 - d) * below;                  // 1 inside, soft 0.25 edge
        const core = cl(1.35 - Math.hypot(u / (wv * 0.62 + 1e-4), (v - 0.3) / 0.42)) * body;
        const blue = cl(1 - Math.hypot(u / 0.11, (v - 0.04) / 0.07)) * 0.55;
        // colour ramp: orange mantle → yellow → white core
        let R = 255 * body, Gc = (95 + 130 * cl(body * 1.6 - 0.5)) * body, B = 24 * body;
        R = lerp(R, 255, core); Gc = lerp(Gc, 250, core); B = lerp(B, 225, core * 0.9);
        const tipFade = 1 - cl((v - 0.7) / 0.3) * 0.55;
        R *= tipFade; Gc *= tipFade; B *= tipFade;
        R += 60 * blue * (1 - body); Gc += 90 * blue * (1 - body); B += 255 * blue * (1 - body * 0.6);
        const i = ((fy0 + y) * N + fx0 + x) * 4;
        D[i] = Math.min(255, R); D[i + 1] = Math.min(255, Gc); D[i + 2] = Math.min(255, B); D[i + 3] = 255;
      }
    }
  });
}

export function glowSoft() {
  const N = 256;
  return imageDataCanvas(N, N, (D) => { for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const r = Math.hypot(x - 127.5, y - 127.5) / 128, a = cl(Math.exp(-r * r * 5.5) - 0.004) * cl((1 - r) * 8); const i = (y * N + x) * 4; D[i] = D[i + 1] = D[i + 2] = 255; D[i + 3] = a * 255; } });
}
export function sparkleStar() {
  const N = 256;
  return imageDataCanvas(N, N, (D) => {
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const dx = (x - 127.5) / 128, dy = (y - 127.5) / 128, r = Math.hypot(dx, dy);
      const ray = Math.exp(-Math.abs(dx) * 60) * cl(1 - Math.abs(dy)) ** 2 + Math.exp(-Math.abs(dy) * 60) * cl(1 - Math.abs(dx)) ** 2;
      const diag = (Math.exp(-Math.abs(dx - dy) * 70) + Math.exp(-Math.abs(dx + dy) * 70)) * cl(1 - r * 1.9) * 0.35;
      const core = Math.exp(-r * r * 60);
      const a = cl(ray * 0.9 + diag + core);
      const i = (y * N + x) * 4; D[i] = D[i + 1] = D[i + 2] = 255; D[i + 3] = a * 255;
    }
  });
}

/* out-of-focus dark room behind the table: warm candle + fairy-light bokeh, very dark */
export function bokehPlate(W = 3840, H = 2160) {
  const c = mk(W, H), x = c.getContext('2d'), r = rng(303);
  const g = x.createRadialGradient(W * 0.5, H * 0.7, 0, W * 0.5, H * 0.7, W * 0.7);
  g.addColorStop(0, '#120a06'); g.addColorStop(0.5, '#080405'); g.addColorStop(1, '#020103');
  x.fillStyle = g; x.fillRect(0, 0, W, H);
  // faint window frame and shelf shapes, far out of focus
  x.filter = 'blur(60px)';
  x.fillStyle = 'rgba(30,24,40,.55)'; x.fillRect(W * 0.62, H * 0.08, W * 0.2, H * 0.42);
  x.fillStyle = 'rgba(10,6,4,.8)'; x.fillRect(W * 0.715, H * 0.08, W * 0.012, H * 0.42); x.fillRect(W * 0.62, H * 0.28, W * 0.2, H * 0.012);
  x.fillStyle = 'rgba(40,20,10,.5)'; x.fillRect(W * 0.05, H * 0.36, W * 0.3, H * 0.05);
  x.filter = 'none';
  const disc = (cx, cy, rad, col, a) => {
    const gg = x.createRadialGradient(cx, cy, 0, cx, cy, rad);
    gg.addColorStop(0, `rgba(${col},${a * 0.75})`); gg.addColorStop(0.82, `rgba(${col},${a})`); gg.addColorStop(0.93, `rgba(${col},${a * 1.15})`); gg.addColorStop(1, `rgba(${col},0)`);
    x.fillStyle = gg; x.beginPath(); x.arc(cx, cy, rad, 0, 7); x.fill();
  };
  x.globalCompositeOperation = 'lighter';
  // a garland of fairy lights strung across the back of the room
  for (let i = 0; i < 46; i++) { const t = i / 45, cx = lerp(-100, W + 100, t), cy = H * (0.2 + 0.1 * Math.sin(t * Math.PI * 2.4 + 1)) + (r() - 0.5) * 40; disc(cx, cy, 34 + r() * 30, r() < 0.8 ? '255,190,110' : '255,150,90', 0.05 + r() * 0.06); }
  // a few big soft candle bokeh lower down
  for (let i = 0; i < 9; i++) disc(r() * W, H * (0.3 + r() * 0.3), 90 + r() * 120, '255,160,80', 0.03 + r() * 0.04);
  x.globalCompositeOperation = 'source-over';
  return c;
}
