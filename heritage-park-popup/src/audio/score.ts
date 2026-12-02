// Audio (spec §8): the prototype's generative music box and paper SFX, ported to work on any
// BaseAudioContext (live AudioContext or OfflineAudioContext for export). Randomness is seeded so
// the export is repeatable.
import { OPEN0, OPEN1, FIREWORK_T, TITLE_RISE, TITLE_UNROLL, TITLE_OPEN, TURNS, BAR, CAROL_BARS, BAND_T, RESOLVE_T, CLOSE0, CLOSE1, rng } from '../core/timeline';

export interface Bus { ctx: BaseAudioContext; out: GainNode; noise: AudioBuffer; r: () => number }
const mtof = (m: number) => 440 * 2 ** ((m - 69) / 12);

/** master chain: compressor ← master gain ← bus (+55 % send to a 3.4 s convolution reverb) */
export function makeBus(ctx: BaseAudioContext, dest: AudioNode, seed = 7): Bus {
  const r = rng(seed);
  const len = Math.floor(ctx.sampleRate * 3.4), ib = ctx.createBuffer(2, len, ctx.sampleRate);
  for (let c = 0; c < 2; c++) { const d = ib.getChannelData(c); for (let i = 0; i < len; i++) d[i] = (r() * 2 - 1) * (1 - i / len) ** 2.6; }
  const rev = ctx.createConvolver(); rev.buffer = ib; const rg = ctx.createGain(); rg.gain.value = 0.6; rev.connect(rg); rg.connect(dest);
  const noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate); const nd = noise.getChannelData(0); for (let i = 0; i < nd.length; i++) nd[i] = r() * 2 - 1;
  const out = ctx.createGain(); out.connect(dest); const snd = ctx.createGain(); snd.gain.value = 0.55; out.connect(snd); snd.connect(rev);
  return { ctx, out, noise, r };
}

function env(g: GainNode, t: number, a: number, pk: number, d: number) { g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(pk, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + d); }
function bell(B: Bus, t: number, m: number, v = 0.16, d = 2.4) {
  const f = mtof(m);
  ([[1, 1, d], [2, 0.22, d * 0.45], [3.99, 0.1, d * 0.18], [5.4, 0.04, d * 0.1]] as const).forEach(([r, a, dd]) => {
    const o = B.ctx.createOscillator(), g = B.ctx.createGain(); o.frequency.value = f * r; env(g, t, 0.004, v * a, dd); o.connect(g); g.connect(B.out); o.start(t); o.stop(t + dd + 0.1);
  });
}
function pad(B: Bus, t: number, ms: number[], d: number, v = 0.03) {
  ms.forEach((m) => [-7, 7].forEach((c) => {
    const o = B.ctx.createOscillator(), f = B.ctx.createBiquadFilter(), g = B.ctx.createGain();
    o.type = 'sawtooth'; o.frequency.value = mtof(m); o.detune.value = c; f.type = 'lowpass'; f.frequency.value = 1100;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + 0.5); g.gain.setValueAtTime(v, t + d); g.gain.linearRampToValueAtTime(0, t + d + 1.1);
    o.connect(f); f.connect(g); g.connect(B.out); o.start(t); o.stop(t + d + 1.2);
  }));
}
function bass(B: Bus, t: number, m: number, d: number, v = 0.2) { const o = B.ctx.createOscillator(), g = B.ctx.createGain(); o.frequency.value = mtof(m); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + 0.03); g.gain.exponentialRampToValueAtTime(0.0001, t + d); o.connect(g); g.connect(B.out); o.start(t); o.stop(t + d + 0.05); }
function nz(B: Bus, t: number, d: number, v: number, ft: BiquadFilterType, f0: number, f1: number, q = 1) {
  const s = B.ctx.createBufferSource(), f = B.ctx.createBiquadFilter(), g = B.ctx.createGain();
  s.buffer = B.noise; s.loop = true; s.loopStart = B.r() * 0.5; f.type = ft; f.Q.value = q; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + d);
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + Math.min(0.004, d * 0.3) + (d > 1 ? d * 0.6 : 0)); g.gain.exponentialRampToValueAtTime(0.0001, t + d);
  s.connect(f); f.connect(g); g.connect(B.out); s.start(t, B.r() * 0.5); s.stop(t + d + 0.05);
}
function jingle(B: Bus, t: number, v: number) { for (let k = 0; k < 4; k++) nz(B, t + k * 0.02 + B.r() * 0.01, 0.11, v, 'bandpass', 6500 + B.r() * 3500, 7000, 3); }
function boom(B: Bus, t: number, v: number) { const o = B.ctx.createOscillator(), g = B.ctx.createGain(); o.frequency.setValueAtTime(95, t); o.frequency.exponentialRampToValueAtTime(42, t + 0.9); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 1.6); o.connect(g); g.connect(B.out); o.start(t); o.stop(t + 1.7); }
function pop(B: Bus, t: number) { nz(B, t, 0.35, 0.08, 'lowpass', 2500, 300); bell(B, t + 0.05, 96 + Math.floor(B.r() * 5), 0.05, 1.2); }

/** Carol of the Bells (G minor, 3/4, bar 1.08 s) through the first five spreads, then the band plays
 *  We Wish You a Merry Christmas (G major, same tempo) and resolves as the title scroll opens.
 *  Both melodies are traditional and in the public domain. */
export function score(B: Bus, T: number) {
  nz(B, T + 0.2, 2.4, 0.1, 'bandpass', 300, 3200, 0.8);
  pad(B, T, [55, 58, 62], 1.3, 0.026);
  [67, 70, 74, 79, 82, 86, 91].forEach((m, i) => bell(B, T + 0.15 + i * 0.07, m, 0.11, 2.2));
  const T0 = T + 1.32, Bar = BAR, q = Bar / 3, ch = [[55, 58, 62], [53, 58, 62], [51, 55, 58], [50, 54, 57]], bs = [43, 41, 39, 38];
  // sections of 4 bars: 0 ostinato · 1 top line · 2 octave lift · 3 full · 4 gentle · 5 top · 6 lift · 7 full · 8 gentle · 9 full
  for (let i = 0; i < CAROL_BARS; i++) {
    const tb = T0 + i * Bar, c = i % 4, sec = Math.floor(i / 4);
    const up = sec === 2 || sec === 6 || sec === 9, full = sec === 3 || sec === 7 || sec === 9, gentle = sec === 4 || sec === 8;
    pad(B, tb, ch[c], Bar - 0.1, full ? 0.04 : gentle ? 0.028 : 0.032); bass(B, tb, bs[c], Bar * 0.95, gentle ? 0.14 : 0.2);
    ([[0, 70, 0.16], [q, 69, 0.12], [q * 1.5, 70, 0.12], [q * 2, 67, 0.15]] as const).forEach(([o, m, v]) => { bell(B, tb + o, m, v, 1.8); if (up || full) bell(B, tb + o, m + 12, v * 0.45, 1.4); });
    if (sec >= 1 && !gentle) { const top = (up ? [82, 81, 79, 78] : [74, 72, 70, 69])[c]; bell(B, tb, top, 0.2, 3.2); bell(B, tb, top - 12, 0.07, 2.4); for (let k = 0; k < 3; k++) jingle(B, tb + k * q, full ? 0.07 : 0.04); }
    if (gentle) bell(B, tb, [74, 72, 70, 69][c], 0.1, 3.2);
  }
  boom(B, T + 4.9, 0.28); [86, 89, 91, 94, 98].forEach((m, i) => bell(B, T + 4.85 + i * 0.045, m, 0.05, 1.4));
  // ---- the band: We Wish You a Merry Christmas ----
  const T1 = T + BAND_T, beat = q;
  boom(B, T1, 0.22); [62, 67, 71, 74, 79, 83, 86].forEach((m, i) => bell(B, T1 - 0.5 + i * 0.05, m, 0.08, 2));
  const mel: [number, number][][] = [
    [[79, 1], [79, 0.5], [81, 0.5], [79, 0.5], [78, 0.5]], [[76, 1], [72, 1], [76, 1]], [[81, 1], [81, 0.5], [83, 0.5], [81, 0.5], [79, 0.5]], [[78, 1], [74, 1], [74, 1]],
    [[83, 1], [83, 0.5], [84, 0.5], [83, 0.5], [81, 0.5]], [[79, 1], [76, 1], [74, 0.5], [74, 0.5]], [[76, 1], [81, 1], [78, 1]], [[79, 2], [74, 1]],
    [[79, 1], [79, 1], [79, 1]], [[78, 2], [78, 1]], [[79, 1], [78, 1], [76, 1]], [[74, 2], [81, 1]],
    [[83, 1], [81, 1], [79, 1]], [[86, 1], [74, 1], [74, 0.5], [74, 0.5]], [[76, 1], [81, 1], [78, 1]], [[79, 3]],
  ];
  const G = [55, 59, 62], C = [52, 55, 60], A7 = [55, 57, 61], D = [54, 57, 62], B7 = [54, 59, 63], Em = [52, 55, 59], D7 = [54, 57, 60], Bm = [54, 59, 62];
  const chords = [G, C, A7, D, B7, Em, D7, G, G, D, Em, D, G, Bm, D7, G], roots = [43, 48, 45, 50, 47, 40, 50, 43, 43, 50, 40, 50, 43, 47, 50, 43];
  bell(B, T1 - beat, 74, 0.17, 1.6); // pickup "We"
  mel.forEach((bar, i) => {
    const tb = T1 + i * Bar; let o = 0;
    for (const [m, d] of bar) { bell(B, tb + o * beat, m, 0.18, 1.6 + d * 0.5); bell(B, tb + o * beat, m - 12, 0.06, 1.4); o += d; }
    if (i < 15) pad(B, tb, chords[i], Bar - 0.1, 0.036); bass(B, tb, roots[i], Bar * 0.6, 0.18); bass(B, tb + 2 * beat, roots[i] + 7, Bar * 0.3, 0.1);
    for (let k = 0; k < 3; k++) jingle(B, tb + k * beat, k === 0 ? 0.08 : 0.05);
    if (i % 2 === 1) boom(B, tb, 0.06);
  });
  // ---- resolution: G major as the title scroll opens ----
  const TE = T + RESOLVE_T; bass(B, TE, 43, 4.5, 0.26); pad(B, TE, [55, 59, 62, 67], 4, 0.045); boom(B, TE, 0.45);
  [67, 71, 74, 79, 83, 86, 91].forEach((m, i) => bell(B, TE + i * 0.06, m, 0.13, 3)); bell(B, TE + 0.5, 79, 0.22, 5); bell(B, TE + 0.5, 91, 0.07, 4.5);
  for (let k = 0; k < 6; k++) jingle(B, TE + k * 0.09, 0.05);
}
function rustle(B: Bus, t: number, d: number, v: number) { for (let k = 0; k < d * 34; k++) nz(B, t + B.r() * d, 0.015 + B.r() * 0.05, v * (0.3 + B.r()), 'bandpass', 1400 + B.r() * 4200, 2600, 1.4); nz(B, t, d, v * 0.35, 'highpass', 2500, 1800, 0.7); }
function flap(B: Bus, t: number, v: number) {
  nz(B, t, 0.16, v, 'lowpass', 2200, 380, 0.8);
  const o = B.ctx.createOscillator(), g = B.ctx.createGain(); o.frequency.setValueAtTime(140, t); o.frequency.exponentialRampToValueAtTime(60, t + 0.12); g.gain.setValueAtTime(v * 0.8, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.2); o.connect(g); g.connect(B.out); o.start(t); o.stop(t + 0.25);
  for (let k = 0; k < 6; k++) nz(B, t + B.r() * 0.14, 0.02 + B.r() * 0.03, v * 0.4, 'bandpass', 2000 + B.r() * 3000, 2500, 1.5);
}
/** paper SFX + firework pops */
export function sfx(B: Bus, T: number) {
  rustle(B, T + 0.5, 4.6, 0.05);
  for (let k = 0; k < 7; k++) { const u = 0.55 + k * 0.065; flap(B, T + OPEN0 + (OPEN1 - OPEN0) * u, 0.08 + k * 0.02); }
  flap(B, T + OPEN1 - 0.05, 0.34); rustle(B, T + 3.6, 1.4, 0.04);
  FIREWORK_T.forEach((f) => pop(B, T + f));
  // page turns: a lift, a sweep of paper, and the soft slap of the leaf landing
  // the book closing: a big paper sweep and the heavy thump of the boards
  rustle(B, T + CLOSE0, CLOSE1 - CLOSE0, 0.06); flap(B, T + CLOSE1 - 0.05, 0.4); boom(B, T + CLOSE1, 0.2);
  for (const [a, b] of TURNS) { rustle(B, T + a, b - a, 0.045); nz(B, T + a + (b - a) * 0.35, (b - a) * 0.5, 0.06, 'bandpass', 600, 2600, 0.7); flap(B, T + b - 0.05, 0.22); }
  // the title scroll: rises (soft whoosh), unrolls (paper), opens (bright shimmer)
  nz(B, T + TITLE_RISE, 0.8, 0.05, 'bandpass', 400, 2400, 0.9);
  rustle(B, T + TITLE_UNROLL, TITLE_OPEN - TITLE_UNROLL, 0.06);
  flap(B, T + TITLE_OPEN, 0.2);
  [86, 89, 91, 94, 98, 103].forEach((m, i) => bell(B, T + TITLE_OPEN + i * 0.05, m, 0.06, 1.6));
}
/** recorded music.wav swapped in for the generative score */
export function playBuffer(B: Bus, buf: AudioBuffer, T: number) { const s = B.ctx.createBufferSource(); s.buffer = buf; s.connect(B.out); s.start(T); }

/** render the whole soundtrack offline (48 kHz stereo) for the MP4 */
export async function renderOffline(dur: number, music: ArrayBuffer | null) {
  const ctx = new OfflineAudioContext(2, Math.ceil(48000 * dur), 48000);
  const comp = ctx.createDynamicsCompressor(), master = ctx.createGain(); master.gain.value = 0.9; master.connect(comp); comp.connect(ctx.destination);
  const B = makeBus(ctx, master);
  const T = 0.05;
  if (music) playBuffer(B, await ctx.decodeAudioData(music.slice(0)), T); else score(B, T);
  sfx(B, T);
  return ctx.startRendering();
}

export function wavBytes(buf: AudioBuffer) {
  const ch = buf.numberOfChannels, n = buf.length, sr = buf.sampleRate, out = new DataView(new ArrayBuffer(44 + n * ch * 2));
  const w = (o: number, s: string) => { for (let i = 0; i < s.length; i++) out.setUint8(o + i, s.charCodeAt(i)); };
  w(0, 'RIFF'); out.setUint32(4, 36 + n * ch * 2, true); w(8, 'WAVE'); w(12, 'fmt '); out.setUint32(16, 16, true); out.setUint16(20, 1, true); out.setUint16(22, ch, true);
  out.setUint32(24, sr, true); out.setUint32(28, sr * ch * 2, true); out.setUint16(32, ch * 2, true); out.setUint16(34, 16, true); w(36, 'data'); out.setUint32(40, n * ch * 2, true);
  const data = Array.from({ length: ch }, (_, c) => buf.getChannelData(c));
  for (let i = 0, o = 44; i < n; i++) for (let c = 0; c < ch; c++, o += 2) { const v = Math.max(-1, Math.min(1, data[c][i])); out.setInt16(o, v < 0 ? v * 0x8000 : v * 0x7fff, true); }
  return new Uint8Array(out.buffer);
}
