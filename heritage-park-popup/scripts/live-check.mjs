// Live-mode smoke test: time to "Open the book", streaming of later spreads, frames at given times.
import { chromium } from './pw.mjs';
const [base, outdir, ...ts] = process.argv.slice(2);
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
page.on('pageerror', (e) => console.log('[pageerror]', e.message));
page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') { const t = m.text(); if (!t.includes('GPU stall')) console.log('[page]', t.slice(0, 200)); } });
let bytes = 0; page.on('response', async (r) => { try { bytes += (await r.body()).length; } catch {} });
const t0 = Date.now();
await page.goto(`${base}/?tier=desktop&debug=1`);
await page.waitForFunction(() => !document.getElementById('go').disabled, null, { timeout: 600000 });
console.log(`ready after ${((Date.now() - t0) / 1000).toFixed(1)} s, ${(bytes / 1e6).toFixed(1)} MB fetched`);
await page.evaluate(() => (window.__pause = true)); // software GL is ~7 s/frame here; let downloads finish
await page.waitForFunction(() => window.__assets && [2, 3, 4, 5, 6].every((s) => window.__assets.spreadReady(s)), null, { timeout: 600000 });
console.log(`all spreads streamed after ${((Date.now() - t0) / 1000).toFixed(1)} s, ${(bytes / 1e6).toFixed(1)} MB fetched`);
await page.evaluate(() => (window.__pause = false));
for (const t of ts) {
  await page.evaluate((t) => window.__seek(+t), t);
  await page.waitForTimeout(6000);
  const dbg = await page.evaluate(() => document.getElementById('dbg')?.textContent.replace(/\n/g, ' | '));
  await page.screenshot({ path: `${outdir}/live_${t}.png` });
  console.log('t', t, dbg);
}
await browser.close();
