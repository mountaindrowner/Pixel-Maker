// Master timeline (spec §4.1). Everything animates from one clock t (seconds since "Open the book").
export const S = 0.0005; // metres per design unit
export const OPEN0 = 0.6, OPEN1 = 4.9;
export const DURATION = 24;

export const clamp01 = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const ease = (p: number) => (p < 0.5 ? 4 * p * p * p : 1 - (-2 * p + 2) ** 3 / 2); // easeInOutCubic

export const openAt = (t: number) => ease(clamp01((t - OPEN0) / (OPEN1 - OPEN0)));
export const phiAt = (t: number) => Math.PI * (1 - openAt(t));
export const camAt = (t: number) => ease(clamp01((t - 0.2) / 6.2));

export const SPARKLE_T = 4.85;
/** the title scroll: rises once the close-ups end and the camera pulls back, then unrolls */
export const TITLE_RISE = 8.6, TITLE_UNROLL = 9.4, TITLE_OPEN = 10.7, TITLE_SHIMMER = 11.05;
export const FIREWORK_T = [18.6, 19.25, 19.9, 20.8, 21.6];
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
