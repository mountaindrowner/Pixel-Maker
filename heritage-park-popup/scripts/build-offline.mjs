// Bundle the live page into ONE self-contained HTML file (opens offline by double-click, music included).
// Every texture, outline, font and script is embedded; a tiny fetch shim serves them from memory.
//   npm run build && node scripts/build-offline.mjs  →  out/christmas-heritage-park.html
import fs from 'fs';
import path from 'path';

const D = 'dist', html = fs.readFileSync(`${D}/index.html`, 'utf8');
const files = {};
const add = (rel) => { files[rel] = fs.readFileSync(path.join(D, rel)).toString('base64'); };
add('assets/manifest.json');
for (const f of fs.readdirSync(`${D}/assets`)) if (/(_outline\.json|_twinkle\.png|pageedge_albedo\.png)$/.test(f)) add(`assets/${f}`);
for (const f of fs.readdirSync(`${D}/assets/web`)) add(`assets/web/${f}`);
const types = { json: 'application/json', webp: 'image/webp', png: 'image/png', jpg: 'image/jpeg' };

const shim = `<script>
(() => {
  const E = ${JSON.stringify(files)}, T = ${JSON.stringify(types)}, real = window.fetch.bind(window);
  const key = (u) => { u = String(u); try { u = new URL(u, location.href).href; } catch {} const i = u.indexOf('assets/'); return i < 0 ? null : u.slice(i).split(/[?#]/)[0]; };
  window.fetch = (u, o) => {
    let k = key(typeof u === 'string' ? u : u.url);
    if (k && !E[k]) k = k.replace('assets/half/', 'assets/web/');
    if (k && E[k]) { const b = Uint8Array.from(atob(E[k]), (c) => c.charCodeAt(0)); return Promise.resolve(new Response(b, { status: 200, headers: { 'content-type': T[k.split('.').pop()] || 'application/octet-stream' } })); }
    if (k) return Promise.resolve(new Response('', { status: 404 }));
    return real(u, o);
  };
})();
</script>`;

const jsFile = html.match(/src="\.\/(assets\/index-[^"]+\.js)"/)[1];
const cssFile = html.match(/href="\.\/(assets\/index-[^"]+\.css)"/)[1];
let css = fs.readFileSync(path.join(D, cssFile), 'utf8');
// keep the latin font subset as an inline data URI; drop the other subsets
css = css.replace(/@font-face\{[^}]*\}/g, (ff) => {
  if (!/latin-600-italic[^"')]*\.woff2/.test(ff) || /latin-ext/.test(ff)) return '';
  return ff.replace(/url\(\.?\/?([^)]+?\.woff2)\)[^,;]*(,[^;]*)?/, (m, f) => `url(data:font/woff2;base64,${fs.readFileSync(path.join(D, 'assets', path.basename(f))).toString('base64')}) format("woff2")`);
});
const js = fs.readFileSync(path.join(D, jsFile), 'utf8').replace(/<\/script/g, '<\\/script');
let out = html
  .replace(/<script type="module"[^>]*><\/script>/, '')
  .replace(/<link rel="stylesheet"[^>]*>/, () => `<style>${css}</style>`) // function replacers: the code contains '$' sequences
  .replace('</head>', () => `${shim}\n</head>`)
  .replace('</body>', () => `<script type="module">${js}</script>\n</body>`);
fs.mkdirSync('out', { recursive: true });
fs.writeFileSync('out/christmas-heritage-park.html', out);
console.log(`wrote out/christmas-heritage-park.html  ${(Buffer.byteLength(out) / 1e6).toFixed(1)} MB, ${Object.keys(files).length} embedded files`);
