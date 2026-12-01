// Render stills from the real app (headless Chromium, software GL) for review.
// Usage: node scripts/shot.mjs <url-base> <outdir> <w> <h> t1 t2 ...
import { chromium } from './pw.mjs';
const [base, outdir, w, h, ...ts] = process.argv.slice(2);
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--enable-webgl'] });
const page = await browser.newPage({ viewport: { width: +w, height: +h } });
page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') console.log('[page]', m.type(), m.text().slice(0, 300)); });
page.on('pageerror', (e) => console.log('[pageerror]', e.message));
await page.goto(`${base}/?render=1&auto=0&w=${w}&h=${h}`);
await page.waitForFunction(() => window.__ready || document.getElementById('err')?.hidden === false, null, { timeout: 600000 });
const err = await page.evaluate(() => document.getElementById('err')?.hidden === false ? document.getElementById('err').textContent : null);
if (err) { console.log('ERROR', err); process.exit(1); }
for (const t of ts) {
  const t0 = Date.now();
  await page.evaluate((t) => window.__renderOne(+t), t);
  await page.evaluate((t) => window.__renderOne(+t), t);
  await page.screenshot({ path: `${outdir}/t${t}.png` });
  console.log('t', t, Date.now() - t0, 'ms');
}
await browser.close();
