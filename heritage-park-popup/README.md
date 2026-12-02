# Christmas at Heritage Park: candlelit pop-up book

A 24-second cinematic piece. A crimson cloth-bound book on a walnut table opens by candlelight, and its pages lift a paper Heritage Park:
The Crossroads sanctuary, the octagonal gazebo and the tree, café lights on the iron fence, the Hot Cocoa and Christmas Market huts, families at the
café tables. Five page turns follow: the Christmas Market up close (jewelry, a bakery, a thrift rack, happy shoppers); the food trucks (550 Pizzeria and LaFe, families at the round tables, the snowman); a bouncy castle and petting zoo; the playground with ring toss, prizes and bean-bag toss; and a Christmas band on a curtained stage playing for a crowd. Then the book closes and the title scroll rises out of the cover and unrolls: *Church of the Crossroads · Christmas at Heritage Park*, with fireworks. Music: Carol of the Bells, then the band plays We Wish You a Merry Christmas (both public domain). Runs 67 s. It runs as an interactive web page and exports frame-exactly to MP4 for Sunday screens.

This is the production rebuild of `reference/reference-prototype.html` to the spec in `christmas-heritage-park-popup-spec.md`.
It uses Three.js with real point-light shadows, PBR cardstock, cloth, foil, wax and walnut, plus AO, depth of field, bloom, ACES, grain and letterbox.

## Run it
```bash
npm install
npm run dev            # http://localhost:5173   (?debug=1 shows t, φ, crease elevation, fps)
npm test               # fold math: perpendicular crease, fit rules, no piece crosses another or dips under a page
npm run build          # static site in dist/ (≈12 MB), host anywhere
```
Controls: **Open the book**, plus mute, replay and full screen. Phones get a lighter tier automatically, or force one with `?tier=phone|desktop`.
`prefers-reduced-motion` jumps straight to the open scene with no sway; the music still plays.

## Portrait (9:16)
`?portrait=1` (or `window.__PORTRAIT = true` before the script) frames the piece 9:16 — full screen on phones, a centred panel on
wide screens. Any portrait viewport is framed by width so the pop-up fills it. For a vertical MP4: `node scripts/render.mjs --w 1080 --h 1920 --fps 30 --dur 67`.

## Offline single file
```bash
npm run offline   # → out/christmas-heritage-park.html (~8 MB): opens by double-click, no internet, music included
```

## Export the MP4 (spec §10)
```bash
npm run build
node scripts/render.mjs --w 3840 --h 2160 --fps 60 --gpu   # 4K60 + 1080p downscale → out/
node scripts/render.mjs --w 1920 --h 1080 --fps 60         # 1080p60 only
node scripts/render.mjs --loop --gpu                       # 9 s seamless hold loop (no audio) for the announcement slot
node scripts/render.mjs --png ... && npm run encode        # spec's PNG-folder route (frames/f_00000.png)
```
The render opens `/?render=1&w=…&h=…&fps=…&dur=…`, steps `t = frame / fps`, and reads each frame back. A small local server (`scripts/frame-server.mjs`)
pipes the frames into ffmpeg, so there's no multi-GB PNG folder unless you ask for one. The soundtrack is rendered with `OfflineAudioContext`
at 48 kHz and muxed as AAC 320k. Use `--gpu` on a machine with a graphics card: 4K60 then takes minutes. Without a GPU, Chromium falls back to
SwiftShader at roughly 4 s per 1080p frame. `--quality 2` gives full-resolution depth of field and more AO samples.

## Regenerate the art
```bash
npm run assets   # art/*.mjs → art/masters/*.png (4 px per design unit) → public/assets/*.webp + half-res set + manifest.json
```
- `art/pieces.mjs` draws the seven pop-up pieces in gouache style with a die-cut stock border, solid base strip, emissive and twinkle-id maps.
  `art/trace.mjs` traces each half's cut line (marching squares) so every piece is a real 0.8 u-thick card with cream edges (spec §3.5 option A).
- `art/book.mjs` makes the page spread, card back, and cover albedo, foil, normal and roughness. `art/materials.mjs` makes tileable paper, walnut, linen and wax.
  `art/fx.mjs` makes the flame flipbook, glow, sparkle and background bokeh.
- Desktop payload is 8.9 MB and phone payload is 2.4 MB, against the spec budgets of 25 MB and 10 MB.

## Where this differs from the spec, and why
| Spec | Built | Why |
|---|---|---|
| Stack offset: right half lifted on +y, left half along the page bisector (§3.2) | Both halves share one crease foot, moved by `zOff` along the bisector of the two half-normals | The prototype's offsets let a back piece's left half cross a front piece's right half while the cover is at 120–180°, so the §11 intersection test fails. With the new offset each piece nests inside the V of the piece behind it, so nothing ever crosses and the crease stays joined. α = 70° and `zOff` are unchanged. |
| `PointLight` decay 2 | Candle lights use the §7.1 falloff `1/(1+(d/660 u)²)` (patched into three's light chunk) | Pure inverse-square blew out the pages beside the flames and left the scene uneven. The spec's tuned target reads like a real flame plus its bounce. |
| Wax `transmission .15` | Translucency faked with an emissive gradient near the flame, and wax casts no shadow | Transmission needs a second scene pass, which doubles render cost. Without the no-shadow trick, the pillar's own shadow cone would black out the table around each candle. |
| KTX2 / UASTC | WebP (full + half-res sets) | No KTX tooling in this environment. WebP already fits the budgets. Swap in `toktx` output later if you like. |
| `normalBias 0.02` | `0.00025` | The spec value is in world metres. At this scale (1 u = 0.5 mm), 2 cm would detach every shadow. |
| Steeple chapel, red-domed gazebo | The Crossroads front from the street photo: low stucco gable, open arched bell-cote with the cross, rounded centre bay with an arched entrance, arched windows, terracotta wings and two palms, plus the real octagonal brown-shingle gazebo on red pavers. The iron fence with café lights and the round café tables come from the event photos. | §5.8: drawn from your own photos so the community recognises it. |

## Open items for Mark
1. **End card**: add the real date, time and place, and I'll fade it in at t = 22.5 s (§10.4). Nothing has been invented.
2. **Music**: the generative music box is in. Drop a worship-team recording at bar = 1.08 s into `public/assets/music.wav` and it is used automatically, both live and in export.
3. **Snow**: the scene keeps the spec's storybook snow even though Laredo is green in December. A "no snow" variant is a quick palette pass.

## Layout
```
art/        procedural art generator (Node + @napi-rs/canvas)
public/assets/  generated textures, outlines, manifest.json
src/core/   timeline (one clock t), fold math, asset loader
src/scene/  book, pieces, candles, particles, camera, post, materials
src/audio/  score() / sfx() port, offline render, WAV writer
scripts/    render.mjs, frame-server.mjs, encode.sh, capture-reference.mjs, shot.mjs
reference/  prototype + its captured frames (phase 0 targets)
tests/      vitest: fold mechanics
```
