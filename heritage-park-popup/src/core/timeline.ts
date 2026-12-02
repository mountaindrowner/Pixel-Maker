// Master timeline (spec §4.1). Everything animates from one clock t (seconds since "Open the book").
export const S = 0.0005; // metres per design unit
export const OPEN0 = 0.6, OPEN1 = 4.9;
export const DURATION = 34;

export const clamp01 = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const ease = (p: number) => (p < 0.5 ? 4 * p * p * p : 1 - (-2 * p + 2) ** 3 / 2); // easeInOutCubic

export const openAt = (t: number) => ease(clamp01((t - OPEN0) / (OPEN1 - OPEN0)));
export const phiAt = (t: number) => Math.PI * (1 - openAt(t));
export const camAt = (t: number) => ease(clamp01((t - 0.2) / 6.2));

export const SPARKLE_T = 4.85;
/** the title scroll: rises once the close-ups end and the camera pulls back, then unrolls */
/** page turns: leaf 1 (Heritage Park → Christmas Market), leaf 2 (→ food trucks) */
export const TURNS: [number, number][] = [[9.6, 12.3], [17.2, 19.9]];
export const leafAt = (t: number, k: number) => Math.PI * ease(clamp01((t - TURNS[k][0]) / (TURNS[k][1] - TURNS[k][0])));
/** music: 24 bars of 1.08 s from 1.32 s → G-major resolution at 27.24 s */
export const BARS = 24, RESOLVE_T = 1.32 + BARS * 1.08;
/** the title scroll is saved for the end: it rises over the last spread and unrolls before the resolution */
export const TITLE_RISE = 24.2, TITLE_UNROLL = 25.0, TITLE_OPEN = 26.3, TITLE_SHIMMER = 26.65;
export const FIREWORK_T = [0, 0.65, 1.3, 2.2, 3.0].map((d) => 1.32 + 24 * 1.08 + d);
export const FLAP_T = Array.from({ length: 7 }, (_, k) => OPEN0 + (OPEN1 - OPEN0) * (0.55 + 0.065 * k));
/** flash flare opacity (prototype: rises 4.2→4.8, decays to 7.2) */
export const flareAt = (t: number) => clamp01((t - 4.2) / 0.6) * (1 - clamp01((t - 5) / 2.2)) * 0.4;

/* seeded smooth 1-D value noise, deterministic in t (spec §7.2) */
const hash = (i: number, s: number) => {
  let h = (Math.imul(i | 0, 374761393) + Math.imul(Math.floor(s * 1000) | 0, 668265263)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};
export function noise1(x: number, seed: number) {
  const i = Math.floor(x), f = x - i, u = f * f * (3 - 2 * f);
  return hash(i, seed) + (hash(i + 1, seed) - hash(i, seed)) * u;
}
/** candle flicker f(t) = 0.82 + 0.18·(0.55·n(8.3t) + 0.45·n(21t)) */
export const flicker = (t: number, seed: number) => 0.82 + 0.18 * (0.55 * noise1(t * 8.3, seed) + 0.45 * noise1(t * 21, seed + 4));

/* deterministic PRNG (Park–Miller) */
export function rng(seed: number) {
  let s = (Math.abs(Math.floor(seed)) % 2147483646) + 1;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}
