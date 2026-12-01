// Tiny local frame sink for render mode (spec §10.1).
// The page POSTs raw RGBA frames (bottom-up, straight from gl.readPixels) and the soundtrack WAV.
//   mode 'png'  → frames/f_00000.png … (exactly as the spec's encode step expects)
//   mode 'pipe' → frames go straight into ffmpeg (no multi-GB PNG folder), H.264 CRF 14 + yuv420p
import http from 'http';
import fs from 'fs';
import path from 'path';
import { spawn } from 'child_process';
import sharp from 'sharp';

export function startFrameServer({ port = 8787, mode = 'pipe', outDir = 'frames', videoOut = 'out/video-only.mp4', fps = 60, crf = 14, preset = 'slow', onFrame = () => {} } = {}) {
  fs.mkdirSync(outDir, { recursive: true });
  fs.mkdirSync(path.dirname(videoOut), { recursive: true });
  let ff = null, ffDone = null, expected = 0, W = 0, H = 0;
  const pending = new Map();
  const startFfmpeg = (w, h) => {
    ff = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', `${w}x${h}`, '-r', String(fps), '-i', '-', '-vf', 'vflip',
      '-c:v', 'libx264', '-preset', preset, '-crf', String(crf), '-pix_fmt', 'yuv420p', '-movflags', '+faststart', videoOut], { stdio: ['pipe', 'inherit', 'inherit'] });
    ffDone = new Promise((res, rej) => ff.on('close', (c) => (c === 0 ? res() : rej(new Error('ffmpeg exited ' + c)))));
  };
  const writeFrame = (buf) => new Promise((res) => { if (!ff.stdin.write(buf)) ff.stdin.once('drain', res); else res(); });
  const server = http.createServer(async (req, res) => {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', '*');
    if (req.method === 'OPTIONS') { res.writeHead(204); return res.end(); }
    const u = new URL(req.url, 'http://x');
    const chunks = []; for await (const c of req) chunks.push(c);
    const body = Buffer.concat(chunks);
    try {
      if (u.pathname === '/frame') {
        const i = +u.searchParams.get('i'), w = +u.searchParams.get('w'), h = +u.searchParams.get('h');
        if (body.length !== w * h * 4) throw new Error(`frame ${i}: got ${body.length} bytes, expected ${w * h * 4}`);
        if (mode === 'png') {
          await sharp(body, { raw: { width: w, height: h, channels: 4 } }).flip().removeAlpha().png({ compressionLevel: 3 }).toFile(path.join(outDir, `f_${String(i).padStart(5, '0')}.png`));
        } else {
          if (!ff) { W = w; H = h; startFfmpeg(w, h); }
          pending.set(i, body);
          while (pending.has(expected)) { await writeFrame(pending.get(expected)); pending.delete(expected); expected++; }
        }
        onFrame(i);
      } else if (u.pathname === '/audio') {
        fs.writeFileSync(path.join(path.dirname(videoOut), 'audio.wav'), body);
      } else throw new Error('unknown endpoint ' + u.pathname);
      res.writeHead(200); res.end('ok');
    } catch (e) { console.error(e); res.writeHead(500); res.end(String(e)); }
  });
  server.listen(port, '127.0.0.1');
  return {
    server,
    async finish() { server.close(); if (ff) { ff.stdin.end(); await ffDone; } return { W, H, frames: expected }; },
  };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const mode = process.argv.includes('--png') ? 'png' : 'pipe';
  const s = startFrameServer({ mode, onFrame: (i) => { if (i % 60 === 0) console.log('frame', i); } });
  console.log(`frame server on http://127.0.0.1:8787 (${mode})`);
  process.on('SIGINT', async () => { await s.finish(); process.exit(0); });
}
