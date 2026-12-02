// Headless, frame-exact MP4 export (spec §10).
//   npm run build
//   node scripts/render.mjs --w 3840 --h 2160 --fps 60            → out/christmas-heritage-park-2160p.mp4
//   node scripts/render.mjs --w 1920 --h 1080 --fps 60            → out/christmas-heritage-park-1080p.mp4
//   node scripts/render.mjs --loop                                 → out/christmas-heritage-park-loop.mp4 (t 24→34, crossfaded)
// Flags: --png (write frames/f_00000.png instead of piping to ffmpeg), --gpu (use the machine's GPU; default on
// machines without one is SwiftShader), --quality 2 (full-res DOF + 16 AO samples), --url <running app>.
import http from 'http';
import fs from 'fs';
import path from 'path';
import { execFileSync } from 'child_process';
import { chromium } from './pw.mjs';
import { startFrameServer } from './frame-server.mjs';

const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i < 0 ? d : process.argv[i + 1]; };
const flag = (k) => process.argv.includes('--' + k);
const LOOP = flag('loop');
const W = +arg('w', 1920), H = +arg('h', 1080), FPS = +arg('fps', 60);
const START = +arg('start', LOOP ? 24 : 0), DUR = +arg('dur', LOOP ? 10 : 24);
const PORT = +arg('port', 8787), QUALITY = +arg('quality', 1);
const NAME = arg('name', LOOP ? 'christmas-heritage-park-loop' : `christmas-heritage-park-${H}p`);
const OUT = path.resolve(arg('out', 'out'));
const mode = flag('png') ? 'png' : 'pipe';
const NOAUDIO = flag('noaudio'); // segment renders: video only, no mux

// static server for dist/ unless a URL is given
let base = arg('url', null), staticServer = null;
if (!base) {
  const root = path.resolve('dist');
  if (!fs.existsSync(path.join(root, 'index.html'))) { console.error('dist/ not found - run `npm run build` first (or pass --url http://localhost:5173)'); process.exit(1); }
  const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webp': 'image/webp', '.png': 'image/png', '.jpg': 'image/jpeg', '.woff2': 'font/woff2', '.woff': 'font/woff', '.wav': 'audio/wav' };
  staticServer = http.createServer((req, res) => {
    const p = path.join(root, decodeURIComponent(new URL(req.url, 'http://x').pathname).replace(/\/$/, '/index.html'));
    if (!p.startsWith(root) || !fs.existsSync(p)) { res.writeHead(404); return res.end(); }
    res.writeHead(200, { 'Content-Type': types[path.extname(p)] || 'application/octet-stream' }); fs.createReadStream(p).pipe(res);
  }).listen(0, '127.0.0.1');
  await new Promise((r) => staticServer.on('listening', r));
  base = `http://127.0.0.1:${staticServer.address().port}`;
}

const frames = Math.round(DUR * FPS), t0 = Date.now();
let last = 0;
const sink = startFrameServer({ port: PORT, mode, fps: FPS, videoOut: path.join(OUT, `${NAME}.video.mp4`), outDir: 'frames', onFrame: (i) => {
  const now = Date.now(); if (now - last > 15000 || i === frames - 1) { last = now; const el = (now - t0) / 1000, per = el / (i + 1); console.log(`frame ${i + 1}/${frames}  ${per.toFixed(2)} s/frame  eta ${((frames - i - 1) * per / 60).toFixed(1)} min`); }
} });

const gpu = flag('gpu');
const browser = await chromium.launch({ args: gpu ? ['--use-angle=gl', '--ignore-gpu-blocklist', '--enable-gpu'] : ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: Math.min(W, 1920), height: Math.min(H, 1080) } });
page.on('pageerror', (e) => console.error('[page]', e.message));
page.on('console', (m) => { if (m.type() === 'error') console.error('[page]', m.text()); });
const url = `${base}/?render=1&w=${W}&h=${H}&fps=${FPS}&dur=${DUR}&start=${START}&port=${PORT}&quality=${QUALITY}${LOOP || NOAUDIO ? '&audio=0' : ''}`;
console.log('rendering', url);
await page.goto(url);
await page.waitForFunction(() => window.__done || window.__error, null, { timeout: 0, polling: 2000 });
const err = await page.evaluate(() => window.__error);
await browser.close();
if (err) { console.error('render failed:', err); process.exit(1); }
const info = await sink.finish();
staticServer?.close();
console.log(`rendered ${info.frames} frames in ${((Date.now() - t0) / 60000).toFixed(1)} min`);

const ff = (...a) => execFileSync('ffmpeg', ['-y', '-loglevel', 'error', ...a], { stdio: 'inherit' });
const video = path.join(OUT, `${NAME}.video.mp4`), wav = path.join(OUT, 'audio.wav'), final = path.join(OUT, `${NAME}.mp4`);
if (mode === 'png') {
  console.log('frames written to frames/ - run scripts/encode.sh to encode (spec §10.2)');
} else if (NOAUDIO) {
  fs.renameSync(video, final);
  console.log('wrote', final);
} else if (LOOP) {
  // 10 s hold → seamless 9 s loop: the last second cross-fades into the first
  ff('-i', video, '-filter_complex', `[0]trim=0:1,setpts=PTS-STARTPTS[a];[0]trim=1:${DUR},setpts=PTS-STARTPTS[b];[b][a]xfade=transition=fade:duration=1:offset=${DUR - 2},format=yuv420p[v]`, '-map', '[v]', '-c:v', 'libx264', '-preset', 'slow', '-crf', '14', '-movflags', '+faststart', final);
  fs.unlinkSync(video);
  console.log('wrote', final);
} else {
  ff('-i', video, '-i', wav, '-c:v', 'copy', '-c:a', 'aac', '-b:a', '320k', '-shortest', '-movflags', '+faststart', final);
  fs.unlinkSync(video);
  console.log('wrote', final);
  if (H > 1080 && !flag('no-1080')) {
    const small = path.join(OUT, 'christmas-heritage-park-1080p.mp4');
    ff('-i', final, '-vf', 'scale=1920:1080:flags=lanczos', '-c:v', 'libx264', '-preset', 'slow', '-crf', '16', '-c:a', 'copy', '-movflags', '+faststart', small);
    console.log('wrote', small);
  }
}
