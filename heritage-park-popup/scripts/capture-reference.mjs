// Phase 0: capture prototype frames as framing/timing targets.
import { chromium } from './pw.mjs';
import path from 'path';
const file = 'file://' + path.resolve('reference/reference-prototype.html');
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 760 } });
await page.goto(file);
await page.waitForFunction(() => document.getElementById('go').textContent.includes('Open the book'), null, { timeout: 180000 });
await page.evaluate(() => document.getElementById('go').classList.add('gone'));
for (const t of [0, 1.6, 2.6, 3.4, 4.1, 8]) {
  await page.evaluate((t) => window.__seek(t), t);
  await page.waitForTimeout(250);
  await page.evaluate((t) => window.__seek(t), t);
  await page.waitForTimeout(120);
  await page.screenshot({ path: `reference/frame-${t}s.png` });
  console.log('captured', t);
}
await browser.close();
