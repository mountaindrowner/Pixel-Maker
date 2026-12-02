// Christmas at Heritage Park - candlelit pop-up book.
// One clock t drives everything (spec §4.1); live playback reads it from the Web Audio clock,
// render mode (?render=1) steps it frame by frame for the MP4 export (§10).
import '@fontsource/cormorant-garamond/600-italic.css';
import * as THREE from 'three';
import { AssetLoader } from './core/assets';
import { S, openAt, phiAt, camAt, flareAt, DURATION, leafAt, TURNS, closeAt } from './core/timeline';
import { leafHeight, LEAF_T } from './scene/book';
import { Book } from './scene/book';
import { Pieces } from './scene/pieces';
import { Candle, CANDLES, patchCandleFalloff, CANDLE_DECAY } from './scene/candles';
patchCandleFalloff();
import { Particles } from './scene/particles';
import { Dressing } from './scene/dressing';
import { TitleScroll } from './scene/title';
import { cameraPose, applyPose, barHeight } from './scene/camera';
import { Post } from './scene/post';
import { shared } from './scene/materials';
import { makeBus, score, sfx, playBuffer, renderOffline, wavBytes, type Bus } from './audio/score';

const Q = new URLSearchParams(location.search);
const RENDER = Q.get('render') === '1';
const DEBUG = Q.get('debug') === '1';
const RM = !RENDER && matchMedia('(prefers-reduced-motion: reduce)').matches;
/** portrait build (?portrait=1 or window.__PORTRAIT): a 9:16 frame — full screen on phones, a centred panel on wide screens */
const PORTRAIT = !RENDER && (Q.get('portrait') === '1' || !!(window as any).__PORTRAIT);
const PHONE = Q.get('tier') === 'phone' || (Q.get('tier') !== 'desktop' && Math.min(innerWidth, innerHeight) < 700);
const $ = (id: string) => document.getElementById(id)!;
if (RENDER) document.body.classList.add('render');

/* ---------------- renderer ---------------- */
const canvas = $('c') as HTMLCanvasElement;
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', preserveDrawingBuffer: RENDER, stencil: false });
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.NoToneMapping;
renderer.toneMappingExposure = 1.3;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const RW = +(Q.get('w') || 1920), RH = +(Q.get('h') || 1080), FPS = +(Q.get('fps') || 60), DUR = +(Q.get('dur') || DURATION), START = +(Q.get('start') || 0);
let DPR = RENDER ? 1 : Math.min(devicePixelRatio || 1, 1.5);
renderer.setPixelRatio(DPR);

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x000000);
const camera = new THREE.PerspectiveCamera(30.4, 16 / 9, 0.02, 8);

/* ---------------- state ---------------- */
let started = false, ready = false, t = 0, frameNo = 0;
let audio: { ctx: AudioContext; master: GainNode; bus: Bus | null; T0: number; music: AudioBuffer | null; muted: boolean } | null = null;
const t0Perf = performance.now();
let title: TitleScroll, dressing: Dressing, frontLight: THREE.SpotLight, book: Book, pieces: Pieces, candles: Candle[] = [], particles: Particles, post: Post;
let cssW = innerWidth, cssH = innerHeight, bar = 0;

/* ---------------- build ---------------- */
const mark = (n: string) => { (window as any).__marks = (window as any).__marks || []; (window as any).__marks.push([n, Math.round(performance.now())]); };
async function build() {
  mark('start');
  const A = new AssetLoader('assets/', RENDER ? '' : PHONE ? 'half/' : 'web/'); assets = A;
  const goText = $('goText'), go = $('go');
  A.onProgress = (p) => { const n = Math.round(p * 100); goText.textContent = `Preparing the book… ${n} %`; go.style.setProperty('--p', n + '%'); };
  await A.loadManifest();
  (window as any).__assets = A;
  await A.loadCore();
  mark('core images');
  // later spreads stream in while the first one plays (render mode waits for everything)
  const rest = A.loadRest(); if (RENDER) await rest; else rest.catch((e) => console.warn('background load', e));

  // environment: a black room with two warm blobs where the candles are (for foil, brass and wax sheen)
  const pm = new THREE.PMREMGenerator(renderer), envScene = new THREE.Scene();
  envScene.background = new THREE.Color(0x020101);
  for (const [x, y, z, s, k] of [[-0.9, 0.45, 0.6, 0.18, 1], [1.0, 0.38, 0.55, 0.15, 0.85], [0, 1.2, -1.4, 0.6, 0.06], [0.1, 1.4, 0.5, 0.5, 0.22]] as const) {
    const m = new THREE.Mesh(new THREE.SphereGeometry(s, 24, 16), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.0, 0.55, 0.22).multiplyScalar(12 * k) }));
    m.position.set(x, y, z); envScene.add(m);
  }
  scene.environment = pm.fromScene(envScene, 0.02).texture;
  scene.environmentIntensity = 1;
  const hemi = new THREE.HemisphereLight(0x3a2c60, 0x1a0c06, 0.12); scene.add(hemi);

  // background: an out-of-focus dark room behind the table
  const bk = A.get(A.manifest.fx.bokeh);
  const plate = new THREE.Mesh(new THREE.PlaneGeometry(9, 9 * 9 / 16), new THREE.MeshBasicMaterial({ map: bk, color: new THREE.Color(4.2, 3.7, 3.4), depthWrite: false }));
  plate.position.set(0, 1.2, -2.6); plate.name = 'plate'; scene.add(plate);
  (window as any).__scene = scene; (window as any).__post = () => post;

  mark('env');
  book = new Book(A); scene.add(book.group);
  dressing = new Dressing(A); scene.add(dressing.group);
  title = new TitleScroll(A); scene.add(title.group);
  // a warm light from up front (an off-screen lantern beside the camera): lights the faces of the
  // pieces and the banner, and throws the cut-outs' shadows back into the scene for depth
  frontLight = new THREE.SpotLight(0xffb86b, 1.7, 0, 0.5, 1.0, CANDLE_DECAY);
  frontLight.position.set(-330 * S, 430 * S, 1250 * S); frontLight.target.position.set(0, 330 * S, 100 * S);
  const SH = RENDER ? 2048 : 1024; frontLight.castShadow = true; frontLight.shadow.mapSize.set(SH, SH);
  frontLight.shadow.camera.near = 0.1; frontLight.shadow.camera.far = 2.5; frontLight.shadow.bias = -0.0003; frontLight.shadow.normalBias = 0.0002; frontLight.shadow.radius = 5;
  scene.add(frontLight, frontLight.target);
  mark('book+dressing+title');
  pieces = new Pieces(A); scene.add(pieces.group);
  mark('pieces');
  CANDLES.forEach((d, i) => { const c = new Candle(A, d, i, RENDER ? 2048 : 1024, RENDER || i === 0); /* live view: only the key candle casts shadows */ candles.push(c); scene.add(c.group); });
  particles = new Particles(A.get(A.manifest.fx.sparkle), A.get(A.manifest.fx.glow), PHONE ? 40 : 70); scene.add(particles.group);
  const RQ = +(Q.get('quality') || 1); // render-mode quality: 1 = export defaults, 2 = slower/finer
  // live view drops ambient occlusion and uses lighter DOF / anti-aliasing; the MP4 export keeps everything
  post = new Post(renderer, scene, camera, { dof: true, dofScale: RENDER ? (RQ > 1 ? 1 : 0.5) : 0.45, ao: RENDER, aoHalf: RW > 2600, aoSamples: RQ > 1 ? 16 : 10, msaa: RENDER ? 4 : PHONE ? 0 : 2 });
  resize();
  // optional recorded music
  try { const r = await fetch('assets/' + A.manifest.audio.music, { method: 'HEAD' }); if (r.ok && (r.headers.get('content-type') || '').includes('audio')) musicUrl = 'assets/' + A.manifest.audio.music; } catch { /* generative score */ }
  mark('post');
  // compile every shader (scene, shadow and post passes) now, behind the loading button, so nothing
  // stalls once the book opens: draw one frame with every spread and the title scroll visible
  goText.textContent = 'Preparing the book… almost ready';
  pose(0, 0);
  try { await renderer.compileAsync(scene, camera); } catch { renderer.compile(scene, camera); }
  const hidden: THREE.Object3D[] = [];
  canvas.style.visibility = 'hidden'; // the warm-up frame is never shown
  scene.traverse((o) => { if (!o.visible) { hidden.push(o); o.visible = true; } });
  post.render(1 / 60);
  hidden.forEach((o) => (o.visible = false));
  pose(0, 0); post.render(1 / 60);
  canvas.style.visibility = '';
  mark('compile');
  ready = true;
  go.removeAttribute('disabled'); goText.textContent = 'Open the book'; go.style.setProperty('--p', '100%');
  (window as any).__ready = true;
}
let musicUrl: string | null = null;
let assets: AssetLoader;

/* ---------------- streaming: keep only the spreads that can be seen soon on the graphics card ---------------- */
const resident = new Map<number, boolean>();
function wantSpread(s: number, tt: number, nS: number) {
  if (!started || tt < 0.01) return s === 1;
  if (closeAt(tt) > 0) return s === nS;
  const from = s === 1 ? -1 : TURNS[s - 2][0] - 4, to = s === nS ? Infinity : TURNS[s - 1][1] + 1;
  return tt >= from && tt <= to;
}
function manageResidency(tt: number) {
  if (RENDER) return;
  const nS = TURNS.length + 1;
  let uploads = 0;
  for (let s = 1; s <= nS; s++) {
    const want = wantSpread(s, tt, nS) && assets.spreadReady(s), is = resident.get(s) ?? false;
    const texs = assets.spreadTextures.get(s); if (!texs) continue;
    if (want && !is) {
      // upload a few textures per frame rather than all at once, to avoid a hitch
      for (const t of texs) { if ((t as any).__up) continue; if (uploads >= 2) break; renderer.initTexture(t); (t as any).__up = true; uploads++; }
      if ([...texs].every((t) => (t as any).__up)) resident.set(s, true);
    } else if (!want && is && !wantSpread(s, tt + 0.5, nS)) {
      for (const t of texs) { t.dispose(); (t as any).__up = false; }
      resident.set(s, false);
    }
    // a page print is drawn only once its texture is on the card (it is always covered by the open spread before that)
    const show = !!resident.get(s); book.spreadMeshes[s - 1]?.forEach((m) => (m.visible = show));
  }
}

/* ---------------- per-frame pose ---------------- */
const keyPos = new THREE.Vector3();
function pose(tt: number, clk: number) {
  const open = openAt(tt), phi = phiAt(tt), cam = camAt(tt);
  shared.time.value = clk;
  const leaves = TURNS.map((_, k) => (started ? leafAt(tt, k) : 0)), nL = leaves.length;
  book.update(phi, open, leaves);
  const lh = (k: number) => leafHeight(k, leaves[k], nL);
  const heights = Array.from({ length: nL + 1 }, (_, s) => ({
    right: s < nL ? lh(s) : 0, left: s === 0 ? 0 : lh(s - 1) + LEAF_T, pivot: s < nL ? lh(s) : 0,
  }));
  const closing = started && closeAt(tt) > 0;
  const fb = pieces.update(phi, leaves, heights, closing);
  candles.forEach((c) => c.update(clk, RM));
  dressing.update(clk, RM);
  title.update(tt, started);
  manageResidency(started ? tt : 0);
  // the front light first rakes across the closed cover (so the foil reads from overhead), then swings to the scene
  const aim = Math.min(1, Math.max(0, (tt - 2.5) / 3)), aimE = aim * aim * (3 - 2 * aim);
  const cl = started ? closeAt(tt) : 0;
  frontLight.target.position.set(254 * (1 - open) * S * (1 - aimE), (20 + 310 * aimE - 120 * cl) * S, 100 * aimE * (1 - cl) * S);
  frontLight.intensity = (1.7 + 0.9 * (1 - aimE) + 0.6 * cl) * (0.94 + 0.06 * candles[0].f);
  const H = canvas.height, W = canvas.width, barPx = bar * (RENDER ? 1 : DPR);
  const inner = Math.max(1, H - 2 * barPx);
  const cp = cameraPose(started ? tt : 0, open, clk, RM, W / inner, H / inner);
  applyPose(camera, cp); post.focus.copy(cp.focus);
  camera.aspect = W / H; camera.updateProjectionMatrix();
  particles.uPx.value = H / (2 * Math.tan((camera.fov * Math.PI) / 360));
  candles[0].flameWorld(keyPos);
  particles.update(tt, clk, started, { pos: keyPos, f: candles[0].f }, RM);
  post.finish.set(barPx, started ? flareAt(tt) : 0, Math.floor(frameNo / 2));
  if (post.dof) post.dof.target = post.focus;
  return { open, phi, fb };
}

/* ---------------- resize ---------------- */
function resize() {
  if (RENDER) { cssW = RW; cssH = RH; renderer.setPixelRatio(1); renderer.setSize(RW, RH, false); canvas.style.width = '100%'; canvas.style.height = '100%'; bar = barHeight(RH, true, RW); }
  else if (PORTRAIT) {
    cssH = innerHeight; cssW = Math.min(innerWidth, Math.round(innerHeight * 9 / 16));
    renderer.setPixelRatio(DPR); renderer.setSize(cssW, cssH, false);
    Object.assign(canvas.style, { width: cssW + 'px', height: cssH + 'px', left: Math.round((innerWidth - cssW) / 2) + 'px' });
    const panel = (id: string) => { const el = $(id); el.style.left = Math.round((innerWidth - cssW) / 2) + 'px'; el.style.right = 'auto'; el.style.width = cssW + 'px'; };
    panel('bot'); bar = barHeight(cssH, false, cssW);
  }
  else { cssW = innerWidth; cssH = innerHeight; renderer.setPixelRatio(DPR); renderer.setSize(cssW, cssH, false); bar = barHeight(cssH, false, cssW); }
  if (!RENDER) document.documentElement.style.setProperty('--bar', bar + 'px');
  post?.setSize(canvas.width, canvas.height);
}
addEventListener('resize', resize);

/* ---------------- audio ---------------- */
async function startAudio() {
  if (!audio) {
    const ctx = new (window.AudioContext || (window as any).webkitAudioContext)({ latencyHint: 'playback' });
    try { if ((navigator as any).audioSession) (navigator as any).audioSession.type = 'playback'; } catch { /* unsupported */ }
    const comp = ctx.createDynamicsCompressor(), master = ctx.createGain(); master.gain.value = 0.9; master.connect(comp); comp.connect(ctx.destination);
    let music: AudioBuffer | null = null;
    if (musicUrl) { try { music = await ctx.decodeAudioData(await (await fetch(musicUrl)).arrayBuffer()); } catch { music = null; } }
    audio = { ctx, master, bus: null, T0: 0, music, muted: false };
  }
  const a = audio;
  if (a.ctx.state === 'suspended') await a.ctx.resume();
  if (a.bus) { const old = a.bus.out; old.gain.setTargetAtTime(0, a.ctx.currentTime, 0.05); setTimeout(() => old.disconnect(), 700); }
  a.bus = makeBus(a.ctx, a.master, 7 + Math.floor(Math.random() * 1000));
  const T = a.ctx.currentTime + 0.05;
  if (a.music) playBuffer(a.bus, a.music, T); else score(a.bus, T);
  sfx(a.bus, T);
  a.T0 = T - 0.05; // visual t = 0 at the tap
}
function liveT() {
  if (!started) return 0;
  if (RM) return 30;
  if (audio && audio.ctx.state === 'running') return audio.ctx.currentTime - audio.T0 - ((audio.ctx as any).outputLatency || 0);
  return (performance.now() - startPerf) / 1000;
}
let startPerf = 0;
async function start() {
  if (!ready) return;
  started = true; startPerf = performance.now();
  $('go').classList.add('gone');
  try { await startAudio(); } catch (e) { console.warn('audio unavailable', e); }
}
$('go').addEventListener('click', start);
$('rep').addEventListener('click', start);
$('snd').addEventListener('click', () => {
  if (!audio) { mutedPending = !mutedPending; } else { audio.muted = !audio.muted; audio.master.gain.setTargetAtTime(audio.muted ? 0 : 0.9, audio.ctx.currentTime, 0.05 / 3); }
  const m = audio ? audio.muted : mutedPending;
  ($('wave') as unknown as SVGElement).style.display = m ? 'none' : ''; $('snd').setAttribute('aria-label', m ? 'Unmute music' : 'Mute music');
});
let mutedPending = false;
const fsOK = document.documentElement.requestFullscreen || (document.documentElement as any).webkitRequestFullscreen;
if (!fsOK) $('fs').style.display = 'none';
$('fs').addEventListener('click', () => {
  const d = document.documentElement as any, doc = document as any;
  try {
    const r = doc.fullscreenElement || doc.webkitFullscreenElement ? (doc.exitFullscreen || doc.webkitExitFullscreen).call(doc) : (d.requestFullscreen || d.webkitRequestFullscreen).call(d);
    r?.catch?.(() => {});
  } catch { /* fullscreen not allowed here */ }
});

/* ---------------- live loop ---------------- */
const slowWin = { t: 0, n: 0 };
let dbg: HTMLElement | null = null, lastNow = performance.now(), fpsAvg = 60;
if (DEBUG) { dbg = document.createElement('div'); dbg.id = 'dbg'; document.body.append(dbg); }
function loop(now: number) {
  requestAnimationFrame(loop);
  if (!ready || (window as any).__pause) return; // __pause: test hook (lets downloads finish on GPU-less CI)
  const dt = Math.min(0.1, (now - lastNow) / 1000); lastNow = now; fpsAvg = fpsAvg * 0.95 + (1 / Math.max(1e-3, dt)) * 0.05;
  // adaptive quality: if the device can't keep up, render fewer pixels (checked every 2 s while playing)
  if (started && !document.hidden) {
    slowWin.t += dt; slowWin.n++;
    if (slowWin.t > 2) {
      const fps = slowWin.n / slowWin.t; slowWin.t = 0; slowWin.n = 0;
      if (fps < 40 && DPR > 0.75) { DPR = Math.max(0.75, DPR - 0.25); resize(); }
      if (fps < 30 && post.ao && post.ao.enabled !== false) post.ao.enabled = false;
    }
  }
  t = seekT ?? liveT();
  const clk = (now - t0Perf) / 1000;
  const { phi, fb } = pose(t, clk);
  post.render(dt); frameNo++;
  if (dbg) dbg.textContent = `t ${t.toFixed(2)} s\nφ ${(phi * 180 / Math.PI).toFixed(1)}°\nelev ${(Math.asin(Math.min(1, fb.elevation)) * 180 / Math.PI).toFixed(1)}°\n${fpsAvg.toFixed(0)} fps  ${PHONE ? 'phone' : 'desktop'}  dpr ${DPR}`;
}
let seekT: number | null = null;
(window as any).__seek = (s: number) => { started = true; seekT = s; $('go').classList.add('gone'); };

/* ---------------- render mode: deterministic frames → local frame server ---------------- */
async function renderMode() {
  const port = Q.get('port') || '8787', url = `http://127.0.0.1:${port}`;
  const W = canvas.width, H = canvas.height, gl = renderer.getContext(), buf = new Uint8Array(W * H * 4);
  const frames = Math.round(DUR * FPS);
  started = true;
  for (let f = 0; f < frames; f++) {
    t = START + f / FPS; frameNo = f;
    pose(t, t + 3.0);
    post.render(1 / FPS);
    gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, buf);
    await fetch(`${url}/frame?i=${f}&w=${W}&h=${H}`, { method: 'POST', body: buf });
    (window as any).__progress = (f + 1) / frames;
  }
  if (Q.get('audio') !== '0') {
    let music: ArrayBuffer | null = null;
    if (musicUrl) music = await (await fetch(musicUrl)).arrayBuffer();
    const ab = await renderOffline(Math.max(DUR, DURATION) + 1, music);
    await fetch(`${url}/audio`, { method: 'POST', body: wavBytes(ab) });
  }
  (window as any).__done = true;
}
(window as any).__renderOne = (tt: number) => { started = true; t = tt; pose(tt, tt + 3.0); post.render(1 / 60); };

build().then(() => {
  if (RENDER) { if (Q.get('auto') !== '0') renderMode().catch((e) => { (window as any).__error = String(e); }); }
  else requestAnimationFrame(loop);
}).catch((e) => {
  console.error(e);
  const el = $('err'); el.hidden = false; el.textContent = 'Could not prepare the book.\n' + (e?.message || e);
  $('goText').textContent = 'Could not prepare the book';
});
void S;
