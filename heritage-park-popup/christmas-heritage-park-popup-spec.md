# Christmas at Heritage Park — Candlelit Pop-Up Book
### Build spec for Claude Code

This document is the complete brief for rebuilding the proof of concept (`reference-prototype.html`, attached) as a production piece. The new build uses real image assets, true 3D lighting and shadows, and an exporter for a 4K MP4 that can play on Sunday screens.

Hand this file and `reference-prototype.html` to Claude Code together. The prototype is the source of truth for motion, timing, fold math and sound. This spec replaces its procedural art with designed images and its faked lighting with real lights.

---

## 0. TL;DR for Claude Code

1. **Stack.** Use Vite + TypeScript + Three.js (r160 or newer) with `postprocessing` for bloom, depth of field, vignette and grain.
2. **Assets.** Load every image listed in §5 from `/public/assets`, using the manifest in §5.9.
3. **Scene.** Build a book on a wooden table, lit only by two candles (point lights with soft shadows).
4. **Pop-up pieces.** There are 7 pieces, each a symmetric V-fold whose pose is computed every frame from the cover angle using the exact math in §3. All pieces share one fold angle, so they stay parallel and can never pass through each other.
5. **Timeline.** Drive everything from a single clock `t` in seconds (§4), so the same code powers both live playback and frame-exact MP4 export (§10).
6. **Audio.** Use the exact schedule in §8: a generative music-box carol plus paper sound effects. Optionally, swap in a recorded `music.wav`.
7. **Build order.** Ship in the phases listed in §11. Each phase has acceptance checks you must pass before moving on.

---

## 1. The piece

### 1.1 What it is

A 24-second cinematic shot runs as follows:

- **0.0 s:** A crimson cloth-bound book lies closed on a walnut table in a dark room. Two pillar candles flicker beside it. The cover is foil-stamped: *Christmas at Heritage Park*.
- **0.6–4.9 s:** The cover swings open. As it opens, folded paper pieces unfold out of the gutter. This is real pop-up mechanics: the opening of the book is what lifts the scenery. The pieces are a night sky, a white church, a Christmas tree and gazebo, strings of lights, Hot Cocoa and Tamales booths, a crowd of families, and a ribbon banner reading *Christmas at Heritage Park*.
- **Camera.** It starts high, looking down at the closed cover from about 50° above the table, and drops to about 13°, a near tabletop-level stage view.
- **4.85 s:** The pieces lock into place with a soft boom and a burst of gold sparkles from the gutter.
- **1.3–18.6 s:** A music-box *Carol of the Bells* ostinato with sleigh bells builds over 16 bars and resolves to G major at 18.6 s.
- **18.6–21.6 s:** Small fireworks burst over the church.
- **21.6–24 s:** The shot holds on the scene: candles flicker, fairy lights twinkle, dust drifts.

### 1.2 Look

- **Lighting.** Dark, candlelit and intimate. The only light is two flames, about 1850 K, warm orange. Everything outside the pools of light falls to near black.
- **Materials.** Fully physical: uncoated cardstock with visible tooth and fibres, linen book cloth, debossed gold foil, waxed walnut, translucent wax.
- **Camera.** Cinematic: shallow depth of field, subtle film grain, a vignette and a slow handheld sway.

### 1.3 Outputs

1. **Web page.** An interactive web page with an *Open the book* button, plus mute, replay and fullscreen controls. It must work on desktop, TV browsers and phones.
2. **MP4.** 3840×2160 at 60 fps (and 1920×1080), H.264 with the AAC audio mixed in, plus an optional 10-second loopable hold for the announcement slot.

---

## 2. Coordinate system and dimensions

The prototype uses **design units (u)**, where 1 u is one prototype pixel. Keep every number in design units and convert once, so you can copy values straight from the prototype.

```
Three.js world (meters) = design units × S,   S = 0.0005   (1 u = 0.5 mm)
```

This gives a 250 mm × 320 mm page, a 89 mm candle and real-world light falloff, which keeps the physically correct lights sensible.

### 2.1 Axes

- **Prototype (CSS book space):**
  - X: right, from 0 to 1000 across the spread, with the gutter at X = 500.
  - Y: toward the reader, from the top edge of the page (0) to the bottom edge (640).
  - Z: up off the page.
- **Three.js:**
  - x: right.
  - y: up.
  - z: toward the camera.

The mapping is:

```
three.x = (X − 500) · S
three.y =  Z        · S
three.z = (Y − 320) · S
```

**Important:** this mapping changes handedness, so do not port the prototype's cross products blindly. §3 restates the fold math natively in Three.js axes.

### 2.2 Book geometry (design units)

| Part | Size / position |
|---|---|
| Page (each side) | 500 × 640. Left page spans X 0–500, right page X 500–1000. Page surface at Z = 0. |
| Page block thickness | 8 (right block Z −8 to 0; the cover's block sits on its inner side) |
| Board | 4 thick, overhangs the page by 8 on the head, tail and fore-edge (508 × 656) |
| Right side stack | board Z −12 to −8, pages Z −8 to 0 |
| Cover (left half when open) | Pivots about the gutter line at Z = 0. Inner page at local Z 0, page block 0 to 8, board 8 to 12. |
| Table surface | Z = −14 (a 2 u gap reads as the book's feet and spine curve) |
| Book contact shadow | Soft ellipse at Z −13.5, offset (+40, −30) away from the key candle |

The **cover pivot** is a `Group` at the gutter (x = 0, y = 0), rotating about the **z axis** (the gutter runs along z):

```
cover.rotation.z = −φ        φ = π (closed, lying on top of the right page) → 0 (open, lying flat to the left)
```

Build the left page and cover in their **open** pose (extending to −x). With `rotation.z = −φ`, the outward direction becomes `(−cos φ, sin φ, 0)`.

---

## 3. Pop-up mechanics: the part that must be exactly right

Every piece is a **symmetric V-fold**:

- One flat card with a vertical crease at its centre line.
- The crease sits on the gutter.
- The right half's base is glued to the right page along a line leaving the gutter at angle α.
- The left half's base is glued to the left page in mirror image.

When the book opens, the crease rises. When it closes, the piece folds flat backward, toward the head of the page, sandwiched between the pages.

**All seven pieces use the same α = 70°.** Because they share α, every piece is a translated copy of the same dihedral shape at every instant. They are always parallel and **cannot intersect**. This is the anti-clipping guarantee, so do not give pieces different angles.

### 3.1 Per-frame math (Three.js axes, unit vectors)

```ts
const ALPHA = 70 * Math.PI / 180, sA = Math.sin(ALPHA), cA = Math.cos(ALPHA);

// φ: π (closed) → 0 (open). Clamp away from π to avoid a zero-length cross product.
function foldBasis(phi: number) {
  const p = Math.min(Math.max(phi, 0), Math.PI - 0.002);
  const sp = Math.sin(p), cp = Math.cos(p);
  const a = new Vector3(sA, 0, cA);                           // right base line: outward + toward reader
  const b = new Vector3(-sA * cp, sA * sp, cA);               // left base line, carried by the left page
  const c = new Vector3(sA*cA*sp, sA*cA*(1+cp), -sA*sA*sp).normalize(); // crease (up when open)
  const nR = new Vector3().crossVectors(a, c);                // right-half front normal (faces reader)
  const negB = b.clone().negate();
  const nL = new Vector3().crossVectors(negB, c);             // left-half front normal
  const elevation = c.y;                                      // 0 flat … 1 upright
  return { a, b, negB, c, nR, nL, elevation };
}
```

Sanity values:

| φ | Crease elevation |
|---|---|
| 90° | about 19° |
| 45° | about 40° |
| 20° | about 63° |
| 0° | 90° (upright) |

The pieces snap up during the last part of the opening. That is correct for shallow V-folds.

### 3.2 Placing each half

Each piece has a half-width `wR`, height `h`, and a crease foot `O` on the gutter at depth `y0`:

```
O = ( 0, zOff, (y0 − 320) ) · S
```

- **Right half:**
  - `PlaneGeometry(wR, h)`, translated so its bottom-left corner (the crease foot) is at the origin.
  - UVs u ∈ [0.5, 1].
  - `matrix.makeBasis(a, c, nR).setPosition(O)`.
- **Left half:**
  - `PlaneGeometry(wR, h)`, translated so its bottom-right corner is at the origin (local x from −wR to 0).
  - UVs u ∈ [0, 0.5].
  - `matrix.makeBasis(negB, c, nL).setPosition(O_L)`.
  - `O_L` is offset along the bisector of the two page normals so it never dips below either page. The left-page normal is `nPageL = (sin φ, cos φ, 0)`, so `up = normalize(nPageL + (0,1,0))` and `O_L = (0,0,(y0−320)·S) + up·zOff·S`.
- **Z-stacking while flat:**
  - `zOff = (0.5 + 0.75·i)·(1 − elevation) + 0.35` design units, where i is the piece index (0 = back).
  - Front pieces lie on top when folded, and the offset collapses as the pieces stand.

### 3.3 Layer table (design units), copied exactly from the prototype

| i | Piece | wR (half-width) | h | y0 (crease foot) | Final art size (2·wR × h) |
|---|---|---|---|---|---|
| 0 | Night sky backdrop | 390 | 380 | 360 | 780 × 380 |
| 1 | Church | 210 | 340 | 385 | 420 × 340 |
| 2 | Tree + gazebo (joined by a snowbank) | 420 | 300 | 408 | 840 × 300 |
| 3 | String lights + lamp posts | 430 | 265 | 432 | 860 × 265 |
| 4 | Hot Cocoa + Tamales booths (joined by a snowbank) | 390 | 185 | 462 | 780 × 185 |
| 5 | Crowd of families | 400 | 148 | 500 | 800 × 148 |
| 6 | Title ribbon banner | 290 | 122 | 538 | 580 × 122 |

**Fit rules.** Every new or resized piece must pass all three, and Claude Code should unit-test them.

1. Folded flat, the piece stays on the page: `y0 ≥ h·sin α`.
2. Folded flat, it doesn't overhang the fore-edge: `wR·sin α + h·cos α ≤ 500`.
3. Open, the outer feet stay on the page: `y0 + wR·cos α ≤ 640`.
4. Every piece must cross the gutter. Free-standing side objects are impossible on a real V-fold, so join them to a partner with a printed strip, such as a snowbank, fence or garland. That is why the tree and gazebo, and the two booths, are each one piece.
5. Every piece needs a solid base strip, at least 10 u tall and fully opaque, along its whole bottom edge. That is the physical hinge. The lights piece gets a low snowy hedge between the posts.

### 3.4 Shadows from cut-outs

- Use `alphaTest: 0.5` on piece materials.
- For point-light shadows, set `mesh.customDistanceMaterial = new MeshDistanceMaterial({ alphaMap, alphaTest: 0.5 })` so the cut-out silhouette casts the shadow, not the rectangle.

### 3.5 Card thickness (realism upgrade)

Real cardstock is about 0.3–0.5 mm thick (0.6–1.0 u).

- **Option A (recommended):**
  - Trace the alpha outline of each half with marching squares, simplified to a tolerance of 1 u.
  - Build it with `ExtrudeGeometry` at depth 0.8 u.
  - Put the front art on the cap and the card-back texture on the rear cap.
  - Give the side walls a flat `#F4EEDF` (the white core of the paper).
- **Option B (cheap):**
  - Use two planes 0.8 u apart: front art and back print.
  - Bake a 1–2 px cream rim into the art's alpha edge.

---

## 4. Timeline and camera

### 4.1 Master clock

Use one clock `t` in seconds, starting when *Open the book* is pressed. **Nothing animates from `performance.now()` directly**, so the export (§10) can step `t` frame by frame.

```
ease(p) = p<.5 ? 4p³ : 1 − (−2p+2)³/2          // easeInOutCubic
clamp01(x)
open = ease(clamp01((t − 0.6) / 4.3))           // cover: 0.6 s → 4.9 s
φ    = π · (1 − open)
cam  = ease(clamp01((t − 0.2) / 6.2))           // camera move: 0.2 s → 6.4 s
```

### 4.2 Camera

In the prototype the camera stays still and the book tilts. In Three.js the book stays still and the camera orbits a target.

| Parameter | Start (cam = 0) | End (cam = 1) |
|---|---|---|
| Elevation above table | 50° | 13° |
| Distance to target (u) | ≈ 1520 | ≈ 1555 |
| Target X (follows the closed book, then centres the spread) | +254·(1 − open) | 0 |
| Target height (u) | 0 | +105 (so the standing pieces sit mid-frame) |
| Vertical FOV | 30.4° | 30.4° |

- **Handheld sway** (always on unless reduced motion is set): elevation `+ 0.7°·sin(0.3·clock)`, roll `0.5°·sin(0.21·clock)`.
- **Depth of field:**
  - Focus on the banner (y0 = 538).
  - Aperture equivalent to about f/2.8 at this scale, so the far table and the candles' far sides soften.
  - Bokeh pass max blur about 0.012.
- **Framing check.** At t = 8 s on a 16:9 frame:
  - Both candle flames sit inside the frame edges.
  - The sky arch sits about 15% below the top letterbox.
  - The page's front edge sits about 13% above the bottom letterbox.
  - Match `reference/frame-8s.png`. Generate it from the prototype; see §11 phase 0.

### 4.3 Events

| t (s) | Event |
|---|---|
| 0.0 | Paper rustle begins (cover lifting); camera starts settling |
| 0.6 | Cover starts opening |
| ~3.0–4.8 | Seven soft paper flaps, back to front, as the pieces pass about 60–85% elevation |
| 4.85 | Gold sparkle burst from the gutter (90 particles); flash flare 0.4 opacity |
| 4.9 | Cover lands; low boom; final paper thump |
| 18.6, 19.25, 19.9, 20.8, 21.6 | Fireworks over the sky piece (gold, red, green, white, gold) |
| 22+ | Hold; ambient loop |

---

## 5. Image assets: what to make, exact sizes, how to make them

### 5.1 Global rules for all illustrated art

- **Resolution:** 4 px per design unit (minimum 3 px). Sizes below are at 4×.
- **Format:** PNG-24 with alpha, sRGB. Export a `KTX2` (UASTC) copy for production.
- **Flat-lit artwork.**
  - No baked shadows, vignettes, glows or paper texture.
  - The engine adds light, paper tooth and shadows; baked lighting will fight the candles.
- **Crease line.**
  - The exact vertical centre `x = W/2` is the fold.
  - Keep faces and small details off it. The steeple and the banner title crossing it is fine and looks authentic.
- **Die-cut margin.**
  - Every silhouette gets a solid border of stock colour `#F3E9D2`, 4 u wide (16 px), all the way around.
  - The alpha edge is the cut line: hard, antialiased by 1 px, with no feathering.
- **Base strip.** The bottom 10 u (40 px) must be fully opaque across the full width (see §3.3).
- **Text** (banner, signs, cover):
  - Never generate lettering with AI.
  - Set it in a design tool using **Cinzel Decorative 700** (title), **Cinzel 700** (signs, cover sub-line) and **Cormorant Garamond Italic 600** (the word "at"). All three are SIL Open Font License, free for this use.

### 5.2 Style guide

- **Style.** Hand-painted gouache or printmaking-style illustration, like a premium pop-up book (Robert Sabuda / Matthew Reinhart). Use simple confident shapes and a limited palette.
- **Palette:**

| Role | Hex |
|---|---|
| Night sky top → horizon | `#060C24` → `#14215A` → `#2B3477` → `#76506E` |
| Snow, shade → lit | `#C4D1EA` → `#EEF2FA` |
| Crimson (banner, awnings, roofs) | `#B3202E` / `#8E1B26` / `#6E0F1B` |
| Pine green | `#1F6B45` / `#17573A` |
| Gold (lettering, star, finials) | `#E8C574`, highlight `#FFF3C4`, shadow `#B98431` |
| Warm window light (pair with emissive) | `#FFD27A` |
| Wood (booths) | `#4E2E1B` / `#7A4A2A` |
| Stock / die-cut margin | `#F3E9D2` |
| Crowd silhouettes | `#0F1736` with a 2 px `#FFB867` top rim |

### 5.3 Pop-up pieces: one albedo and one emissive per piece

Each piece needs two files:

- **Albedo:** `piece_<name>.png`.
- **Emissive:** `piece_<name>_emissive.png`. Same size, black background. Only the things that make light are painted in, at full brightness and their own colour: lit windows, bulbs, lanterns, the tree star, the moon, the star of Bethlehem. This drives bloom and the twinkle animation.

| File | Pixels (4×) | Content |
|---|---|---|
| `piece_sky.png` | 3120 × 1520 | Arched backdrop. Top edge is a smooth arch (12 u margin). Deep night gradient, about 90 stars, 5 four-point twinkle stars, a large star of Bethlehem directly above centre (x = W/2, y ≈ 15%), a moon upper right (≈ 82%, 25%), two layers of distant hills with tiny warm town lights, and a snowy strip along the bottom. |
| `piece_church.png` | 1680 × 1360 | White chapel, centred on the crease. Gabled nave, front steeple with belfry and bell, gold cross on top, rose window, 2 tall arched windows plus 2 small side halls with 2 windows each, an arched wooden door with a wreath. Snow on every roof edge. **Tip:** base it on a photo of your own church or a Heritage Park landmark (see §5.8). |
| `piece_treegaz.png` | 3360 × 1200 | Left: a 4-tier decorated Christmas tree with a gold star, red/gold/blue/silver ornaments, a garland of warm bulbs, and gifts at the base. Right: a Victorian bandstand gazebo with a red domed roof and gold finial, cream columns, a railing, 3 silhouetted carolers with songbooks, and bulbs along the eave. Joined across the bottom by a 30 u snowbank. The middle stays open; this piece frames the church. |
| `piece_lights.png` | 3440 × 1060 | Two iron lamp posts at the far left and right with glowing lantern heads. Three catenary strings of C7 bulbs between them (sags of 120, 74 and 44 u), bulbs every 30 u in warm white, red, green, amber and blue. Wires are 1.6 u dark strips; on a real pop-up these are laser-cut paper bridges. A 10 u snowy hedge strip runs between the post bases. |
| `piece_booths.png` | 3120 × 740 | Left: "Hot Cocoa" booth with a red/white scalloped awning, wooden plank back wall, counter with a garland, a silver pot and three mugs, and steam. Right: "Tamales" booth with a green/white awning, a steamer pot and a plate of tamales in husks. Each has a cream sign board on top (text set in Cinzel 700, `#6A1520`), a hanging lantern and bulbs along the awning edge. Joined by a 16 u snowbank. |
| `piece_crowd.png` | 3200 × 592 | Silhouettes in `#0F1736` with a warm top rim: families, kids with red and yellow balloons, a child on a parent's shoulders, a man in a cowboy hat, someone in a Santa hat, beanies and pom-pom hats, a small dog. Leave a gap at the centre (x 45–57%) so the church door shows. Snow strip along the bottom. |
| `piece_banner.png` | 2320 × 488 | Crimson ribbon arching up (rise ≈ 10% of height), notched tails folded behind at both ends, thin gold rule lines inside the top and bottom edges, holly sprigs at both ends. Lettering: line 1 **"Christmas"** in Cinzel Decorative 700, gold gradient (`#FFF3C4` → `#E4B85A` → `#B98431` → `#F4D98D`) with a 3 u `#4A0610` outline. Line 2 *"at Heritage Park"* in Cormorant Garamond Italic 600, `#FBECC4`. Both lines follow the arch. |

**Card back (shared):** `card_back.png`, 1024 × 1024, tileable. Plain cream stock `#F1EBDE` with a faint repeating printed pattern of tiny 6-arm snowflakes in `rgba(110,130,175,.35)`. It shows while the pieces are still folded.

### 5.4 Pages, cover, book body

| File | Pixels | Content |
|---|---|---|
| `page_spread.png` | 4000 × 2560 | The printed ground under the scene, as one spread (left half → left page, right half → right page). Cream margin of 14 u, then a snowy ground in a gradient from `#7486BD` (head) through `#B6C4E4` to `#EEF2FA` (tail). A cobblestone path from the bottom centre narrowing to the church door at y = 392. Faint printed snowflakes, snow drifts at the bottom corners, a thin gold rule 26 u inside the edge. Flat-lit, no light pools (the candles make those). |
| `cover_albedo.png` | 2032 × 2624 | Crimson linen base colour (`#84142A`-ish, mottled), joint groove 33–38 u from the spine edge, slightly worn and lightened corners on the fore-edge side. |
| `cover_foil_mask.png` | 2032 × 2624 | White-on-black mask of everything stamped in gold: double frame (54/42 rule at 3 u and 66/54 rule at 1.3 u), corner flourishes, a 74 u circle with a 6-arm snowflake at (261, 196), "Christmas" (Cinzel Decorative 700, 52 u) at baseline 352, "at" (Cormorant Italic 600, 31 u) at 396, "Heritage Park" (Cinzel 700, 35 u, +1.5 tracking) at 446, a filigree divider at 505, and a row of 5 stars at 560. |
| `cover_height.png` | 2032 × 2624, 16-bit grey | Emboss height: raised padded panel inside the frame (+3.4, blurred 9 u), foil areas debossed (−2.6, edge blur 1.1 u), spine joint groove (−3.2). Convert to a normal map in the engine or offline. |
| `cover_roughness.png` | 2032 × 2624 | Cloth 0.85, foil 0.28. Use the foil mask as metalness (1.0 on foil). |

### 5.5 Tileable PBR materials (seamless)

| File set | Size | Notes |
|---|---|---|
| `paper_normal.png`, `paper_roughness.png`, `paper_detail.png` | 2048² | Uncoated cardstock. Tooth with features about 2.4 u, cloudy formation about 30 u, long fibres 4–20 u, rare dark flecks and faint blue/red fibres. Detail is a multiply map with an average of about 0.96. Physical repeat: 360 u per tile. **Best source:** scan or photograph real heavyweight uncoated paper under raking light and run it through Materialize or Substance Sampler. |
| `wood_albedo.png`, `wood_normal.png`, `wood_roughness.png` | 4096² | Waxed walnut planks about 46 u wide running toward the camera, cathedral grain, darker latewood rings, seams, occasional butt joints. Roughness around 0.45, glossier along the grain. |
| `linen_albedo.png`, `linen_normal.png` | 1024² | Book cloth weave with a 2.3 u period; crimson albedo. Used on board edges and turn-ins. |
| `pageedge_albedo.png` | 512 × 64 | Stacked page edges: alternating cream and shadow lines every 1.5 u. |
| `wax_albedo.png`, `wax_normal.png` | 1024² | Ivory pillar wax with drips and a slight vertical streak. |

### 5.6 Effects sprites

| File | Size | Content |
|---|---|---|
| `flame_flipbook.png` | 2048² (8×8 frames of 256²) | Candle flame loop: white-yellow core, orange mantle, faint blue base, transparent background. Rendered or filmed against black, then converted to alpha. Played additively at 24 fps with random start frames per candle. |
| `glow_soft.png` | 256² | Radial falloff sprite (bloom halos, sparkles, dust motes). |
| `sparkle_star.png` | 256² | Four-point glint for the sparkle burst. |
| `bokeh_plate.jpg` (optional) | 3840 × 2160 | An out-of-focus dark room behind the table: warm candle and fairy-light bokeh, very dark. Used as the background plane. |

### 5.7 AI image-generation prompts

Use these for the illustrated pieces. Generate at the highest available resolution, upscale to the target size, then clean up and cut out in Photoshop or Affinity:

1. Crop to the exact aspect.
2. Add the 4 u stock-colour die-cut border.
3. Set all lettering by hand.
4. Make sure the base strip is solid.

**Base prompt (prepend to every piece):**

> Flat illustration for a premium pop-up book, hand-painted gouache with crisp printmaking shapes, limited palette, evenly lit with no shadows and no vignette, isolated on a pure white background, high detail, clean edges, no text, no lettering, no paper texture, front-on orthographic view

**Per-piece additions:**

- **Sky:** "a wide arched night sky backdrop, deep navy gradient to dusky violet at the horizon, scattered stars, one bright eight-point star of Bethlehem at top centre, a pale full moon upper right, two layers of soft rolling hills at the bottom with tiny warm town lights, a strip of snow along the base"
- **Church:** "a small white wooden chapel facing the viewer, centred, steeple with an open belfry and golden bell, gold cross, rose window, warm glowing arched windows, wreath on the arched wooden door, snow on all roof edges"
- **Tree + gazebo:** "left: a tall decorated Christmas tree with a gold star and warm string lights; right: a Victorian bandstand gazebo with a red domed roof, cream columns and three silhouetted carolers; joined along the bottom by a continuous low snowbank; empty space in the middle"
- **Lights:** "two black iron lamp posts at the far left and far right with glowing lantern heads, three drooping strings of multicolour C7 Christmas bulbs between them, a low snowy hedge between the posts"
- **Booths:** "two outdoor Christmas market stalls; left with a red and white scalloped awning selling hot cocoa, silver pot and mugs with steam; right with a green and white awning selling tamales from a steamer pot; blank cream sign boards on top; joined by a low snowbank"
- **Crowd:** "a row of dark navy silhouettes of families at a night festival, children with balloons, a child on a parent's shoulders, a man in a cowboy hat, a small dog, warm rim light along the tops of the heads, gap in the middle"
- **Banner:** "an arched crimson ribbon banner with folded notched tails and holly sprigs at both ends, thin gold rules, blank centre for lettering"

**Consistency tips:**

- Generate all seven in one session with the same seed or style reference image.
- Fix the palette afterwards with a gradient map to the hex values in §5.2.
- Keep all line weights the same.

### 5.8 Using your own photos (recommended for the church)

Hand-trace or illustrate the church piece, and optionally the gazebo, from photos of the real building or of Heritage Park, so the community recognises it.

- **Shoot** the façade square-on, at dusk if possible.
- **Trace** in your illustration tool in the §5.2 palette.
- **Centre** the building's axis on the crease.

Your own photos carry no rights issues. Don't use photos of identifiable people; keep the crowd as silhouettes.

### 5.9 Asset manifest (`public/assets/manifest.json`)

```json
{
  "unitsPerPx": 0.25,
  "pieces": [
    { "id": "sky",     "albedo": "piece_sky.png",     "emissive": "piece_sky_emissive.png",     "wR": 390, "h": 380, "y0": 360 },
    { "id": "church",  "albedo": "piece_church.png",  "emissive": "piece_church_emissive.png",  "wR": 210, "h": 340, "y0": 385 },
    { "id": "treegaz", "albedo": "piece_treegaz.png", "emissive": "piece_treegaz_emissive.png", "wR": 420, "h": 300, "y0": 408 },
    { "id": "lights",  "albedo": "piece_lights.png",  "emissive": "piece_lights_emissive.png",  "wR": 430, "h": 265, "y0": 432 },
    { "id": "booths",  "albedo": "piece_booths.png",  "emissive": "piece_booths_emissive.png",  "wR": 390, "h": 185, "y0": 462 },
    { "id": "crowd",   "albedo": "piece_crowd.png",   "emissive": null,                         "wR": 400, "h": 148, "y0": 500 },
    { "id": "banner",  "albedo": "piece_banner.png",  "emissive": null,                         "wR": 290, "h": 122, "y0": 538 }
  ],
  "cardBack": "card_back.png",
  "pages": "page_spread.png",
  "cover": { "albedo": "cover_albedo.png", "foil": "cover_foil_mask.png", "height": "cover_height.png", "roughness": "cover_roughness.png" },
  "materials": {
    "paper": ["paper_normal.png", "paper_roughness.png", "paper_detail.png"],
    "wood":  ["wood_albedo.png", "wood_normal.png", "wood_roughness.png"],
    "linen": ["linen_albedo.png", "linen_normal.png"],
    "wax":   ["wax_albedo.png", "wax_normal.png"],
    "pageEdge": "pageedge_albedo.png"
  },
  "fx": { "flame": "flame_flipbook.png", "glow": "glow_soft.png", "sparkle": "sparkle_star.png", "bokeh": "bokeh_plate.jpg" },
  "audio": { "music": "music.wav", "sfx": "sfx/" }
}
```

On load, validate that every piece image's aspect ratio equals `2·wR / h` within 0.5%, and refuse to start with a clear error if not.

---

## 6. Materials

| Surface | Material | Settings |
|---|---|---|
| Piece fronts | `MeshStandardMaterial` | `map` = piece albedo (sRGB), `alphaTest .5`, `emissiveMap` = piece emissive, `emissive` white, `emissiveIntensity` animated (§7.4). `normalMap` = paper_normal tiled at 360 u (offset randomly per piece so no two pieces share the same patch), `normalScale (0.6, 0.6)`, `roughness .88`, `roughnessMap` = paper_roughness. Multiply `paper_detail` into the albedo in a small `onBeforeCompile` chunk. |
| Piece backs | same | `map` = card_back, same paper maps, `side: BackSide` (or a second plane) |
| Card edges | `MeshStandardMaterial` | `#F4EEDF`, roughness .9 |
| Pages | `MeshStandardMaterial` | page_spread halves + paper maps, roughness .9. Add a subtle gutter curve by bending the 3 % nearest the gutter down 2 u (a vertex shader, or a curved strip). |
| Cover outside | `MeshStandardMaterial` | albedo, normal (from cover_height), roughness map, `metalnessMap` = foil mask, `metalness 1` on foil. Foil colour comes from the albedo under the mask: gold `#D9A852`. Add an env map (§7.3) so the foil has something to reflect. |
| Board edges / turn-ins | linen | roughness .85 |
| Page-block edges | pageedge_albedo | roughness .9 |
| Table | wood maps | `MeshPhysicalMaterial`, `clearcoat .35`, `clearcoatRoughness .35` (waxed sheen catches the flames) |
| Candle wax | `MeshPhysicalMaterial` | wax maps, `transmission .15`, `thickness 20 u`, `attenuationColor #ffb070`, `sheen .3`. Add an emissive gradient on the top 25 % (`#ff9a3c`, intensity scaled by flicker) to fake light glowing through the wax near the flame. |

---

## 7. Lighting

### 7.1 Lights

There is no sun, no sky and almost no ambient light.

| Light | Position (design u, prototype axes) | Three.js | Colour | Strength |
|---|---|---|---|---|
| Candle 1 (key) | base (X −74, Y 612), height 178, diameter 78. Flame at Z = −14 + 178 + 30 = 194 | `PointLight`, `decay 2`, `castShadow` | `#FF9B45` (≈ 1850 K) | 1.0 × flicker₁ |
| Candle 2 (fill) | base (X 1090, Y 596), height 146, diameter 66. Flame at Z = 162 | `PointLight`, `decay 2`, `castShadow` | `#FF9B45` | 0.85 × flicker₂ |
| Ambient | — | `HemisphereLight` | sky `#1a1430`, ground `#0a0604` | very low (≈ 0.085 of the key's level at the book) |

- **Cross-lighting.** The key candle is front-left and the fill front-right. Each V-fold has a lit half and a shaded half, and the title stays readable. Do not move a candle behind the scene.
- **Shadows.** `PCFSoftShadowMap`, a 2048² cube shadow map per light, `shadow.radius 6`, bias −0.0005, `normalBias 0.02`. Phones get one shadowed light at 1024² (§9).
- **Falloff target.**

  ```
  I = 0.085 + Σ k·f·max(0, N·L̂) / (1 + (d/660)²) · 2.5
  ```

  This is what the prototype used. Tune the Three.js intensities and exposure until a surface facing a candle 600 u away reads at about 90 % and the far side of the scene falls to about 10 %.

### 7.2 Flicker (per candle, deterministic in `t`)

```
n(x)  = smooth 1-D value noise (seeded per candle: 3.1, 8.7)
f(t)  = 0.82 + 0.18·(0.55·n(8.3t) + 0.45·n(21t))
light.intensity = base · f
flame sprite: scaleY 0.80 + 0.34f, scaleX 1.05 − 0.12f,
              skewX (n(2.7t) − .5)·16°, translateX (n(4.1t) − .5)·2.4 u
light.position jitters ±1.5 u in x/z with n(4.1t) (moving shadows sell the flame)
```

### 7.3 Environment for the foil

Use a tiny procedural `PMREM` environment: a black room with two warm blobs matching the candle positions. That gives the foil and table clearcoat believable highlights without lighting anything else. Do not use a bright HDRI.

### 7.4 Emissive and bloom

- **Emissive intensity.** Ramp it up as each piece stands: `emissiveIntensity = 2.2 · clamp01((elevation − 0.72)/0.28)`. The fairy lights come on as the scene finishes unfolding.
- **Twinkle.** Multiply the bulb emissive by a per-bulb twinkle. Either encode the bulb ID in the emissive alpha, or use a second noise texture: `0.25 + 0.75·n(t·0.42 + id)`.
- **Bloom** (`UnrealBloom` or `postprocessing` `BloomEffect`): threshold 0.85, strength 0.9, radius 0.6. The flames get a stronger local glow through their sprite.

### 7.5 Post stack, in order

1. **Tone mapping and colour:** ACES Filmic, exposure about 1.1, sRGB output.
2. **Depth of field:** focus on the banner.
3. **Bloom.**
4. **Vignette:** offset .45, darkness .72.
5. **Film grain:** about 3.5 % opacity, re-seeded every other frame.
6. **Letterbox:** black bars clamped to 34–84 px; the controls live in the bottom bar.

### 7.6 Particles

- **Sparkle burst** at 4.85 s: 90 gold particles from the gutter at the crease mid-height. Upward cone ±63°, speed 60–300 u/s, drag 1.2/s, slight negative gravity, life 1.6–3.4 s, additive.
- **Dust motes:** 70 tiny warm motes drifting slowly through the frame. Brightness depends on distance to candle 1's flame on screen.
- **Fireworks:** bursts of 80 radial particles at points across the sky piece's top third, at the §4.3 times. Gravity +70 u/s², life 1.4–2.2 s. Colours: gold `#ffd682`, red `#ff6e6e`, green `#8cffaa`, white `#fffaeb`.
- **No snow.** This is indoors on a table; the prototype dropped snow on purpose.

---

## 8. Audio

Everything is scheduled on the Web Audio clock relative to `T` (press time + 50 ms), and must match the visual clock. In export mode, render the audio offline with `OfflineAudioContext` at 48 kHz and mux it in.

### 8.1 Music: generative music box (port `score()` from the prototype exactly)

- **Key and tempo:** G minor, 3/4. Bar = 1.08 s, beat q = 0.36 s.
- **Bars:** 16 bars start at `T0 = T + 1.32`; the resolution lands at `TE = T0 + 17.28 = T + 18.6`.
- **Intro (T to T + 1.3):**
  - Pad Gm (MIDI 55, 58, 62).
  - Bell glissando 67, 70, 74, 79, 82, 86, 91, spaced 70 ms apart.
  - Filtered-noise whoosh rising from 300 Hz to 3.2 kHz.
- **Each bar i = 0…15** (chord index c = i mod 4):
  - **Chords:** `[55,58,62]` Gm, `[53,58,62]` Gm/F, `[51,55,58]` E♭, `[50,54,57]` D. Detuned saw pad through a 1.1 kHz lowpass.
  - **Pad level:** .026 for bars 0–3, .032 for bars 4–11, .04 for bars 12–15.
  - **Bass (sine):** 43, 41, 39, 38 (G2 F2 E♭2 D2).
  - **Ostinato** (music-box bell): B♭4 (q), A4 (½q), B♭4 (½q), G4 (q), as MIDI 70, 69, 70, 67 at offsets 0, q, 1.5q, 2q. From bar 8 it is doubled an octave up at 45 % level.
  - **Top line** from bar 4: bars 4–7 and 12–15 play `[74,72,70,69][c]`; bars 8–11 play `[82,81,79,78][c]`. Each note is a long bell plus a soft octave below.
  - **Sleigh bells** from bar 4: one jingle per beat, louder from bar 12.
- **Lock hit at T + 4.85 to 4.9:**
  - Low boom: sine sweeping from 95 to 42 Hz.
  - High shimmer bells: 86, 89, 91, 94, 98.
- **Resolution (TE):**
  - G major pad `[55,59,62,67]`.
  - Bass G2 held for 4.5 s.
  - Boom.
  - Bell glissando 67, 71, 74, 79, 83, 86, 91.
  - Long G5 and G6 bells.
  - Six jingles.
- **Bell voice:**
  - Partials at ×1, ×2, ×3.99 and ×5.4, with levels 1, .22, .10 and .04.
  - Decay times d, .45d, .18d and .1d.
  - 4 ms attack.
- **Bus and reverb:**
  - Stereo convolution reverb: 3.4 s of noise with a (1 − x)^2.6 decay, 55 % send.
  - A compressor on the master.

**Licensing.** The *Shchedryk / Carol of the Bells* melody (Leontovych) is in the public domain. Any **recording** you swap in must be your own or licensed. A live recording by your worship team on celesta, glockenspiel or piano with sleigh bells, at bar = 1.08 s, would drop straight in as `music.wav`.

### 8.2 Paper sound effects

These can be recorded sounds or the synth recipes from the prototype.

| t (s) | Sound | Recipe if synthesized |
|---|---|---|
| 0.5–5.1 | Cover and page rustle | 34 crackles/s of 15–65 ms band-passed noise at 1.4–5.6 kHz, plus a broadband high-pass bed |
| 0.6 + 4.3·(0.55 + 0.065k), k = 0…6 | Seven paper flaps, back to front, getting louder | Noise lowpass sweeping 2.2 kHz → 380 Hz over 160 ms, a sine thud 140 → 60 Hz, and 6 tiny crackles |
| 4.85 | Final thump | Same recipe as a flap, at 0.34 |
| 3.6–5.0 | Settle rustle | Quiet crackle bed |
| each firework | Pop | Lowpassed noise burst, then a high random bell |

For recorded sound effects, spend ten minutes recording a real pop-up book and a heavy hardcover being opened. Save as 48 kHz WAV.

### 8.3 Platform notes

- Create the `AudioContext` on the button tap.
- On iOS, set `navigator.audioSession.type = 'playback'` where supported, so the ring/silent switch doesn't mute it.
- Mute ramps the master gain over 50 ms.
- Replay fades the old bus out before scheduling a new one.

---

## 9. Performance and devices

| Tier | Detected by | Settings |
|---|---|---|
| Desktop / TV | min(viewport) ≥ 700 and WebGL2 | Full textures, both candles cast shadows at 2048², DOF, bloom, `devicePixelRatio` capped at 2 |
| Phone | min(viewport) < 700 | Textures at ½ resolution through the KTX2 mip chain, the key candle alone casts a 1024² shadow, half-resolution DOF or none, pixel ratio capped at 1.5, about 40 dust motes |
| Reduced motion | `prefers-reduced-motion` | Jump to the final pose on tap, no sway, no flame skew; music still plays |

- **Load budget:** under 25 MB total on desktop, under 10 MB on phone, using KTX2/UASTC with Zstandard. Show a real progress bar while assets load; the button reads *Preparing the book… n %*.
- **Phone portrait:** frame the scene by width (about 1040 u visible). The candles may sit just off the edges; their glow and light still read.

---

## 10. Export to MP4 for Sunday screens

### 10.1 Deterministic render mode

URL: `/?render=1&w=3840&h=2160&fps=60&dur=24`

- Disable the UI and real-time clocks. `t = frame / fps`, and the flicker, sway, particles and twinkle are all functions of `t` with fixed seeds.
- For each frame:
  1. Step `t`.
  2. Render.
  3. Read the canvas.
  4. POST it as PNG to a tiny local Node server (`scripts/frame-server.mjs`), which writes `frames/f_00000.png …`.
- Render the audio with an `OfflineAudioContext` running the same schedule. Write `audio.wav` (48 kHz, stereo).
- Drive it headlessly with Playwright (`scripts/render.mjs`): launch Chrome with `--use-angle=gl` (or a real GPU), open the render URL, and wait for `window.__done`.

### 10.2 Encode

```bash
ffmpeg -framerate 60 -i frames/f_%05d.png -i audio.wav \
  -c:v libx264 -preset slow -crf 14 -pix_fmt yuv420p -movflags +faststart \
  -c:a aac -b:a 320k -shortest christmas-heritage-park-4k.mp4

ffmpeg -i christmas-heritage-park-4k.mp4 -vf scale=1920:1080:flags=lanczos \
  -c:v libx264 -preset slow -crf 16 -c:a copy christmas-heritage-park-1080p.mp4
```

### 10.3 Optional loop for the announcement slot

Render `t` from 22 to 32 s, a hold with candles, twinkle and motes only, and cross-fade the last 1 s into the first. Export `…-loop.mp4` (no audio, or the ambient bed only). It can sit under spoken announcements or between slides.

### 10.4 Optional date and time card

A final 3-second end card is set in the same type: a gold rule, the event date and time, and the location. It fades in over the held scene at t = 22.5 s. **Fill in the real event details; don't invent them.**

---

## 11. Build plan for Claude Code (phases with acceptance checks)

Work phase by phase, and run the checks before moving on. Paste each phase's prompt as you go.

### Phase 0: Reference capture

> Open `reference-prototype.html` with Playwright at 1280×760. Wait for the button text "Open the book". Call `window.__seek(t)` for t = 0, 1.6, 2.6, 3.4, 4.1, 8 and save the screenshots to `reference/`. These are the targets for framing and timing.

**Check:** six PNGs exist and match the prototype.

### Phase 1: Scaffold and clock

> Create a Vite + TypeScript + Three.js app with a single `Clock` (live and render modes), letterbox UI, and *Open the book* / mute / replay / fullscreen buttons. Implement `ease`, `clamp01`, `open(t)`, `φ(t)` and `cam(t)` from §4.1, plus a debug overlay (`?debug=1`) showing t, φ and elevation.

**Check:** the debug overlay shows φ falling from π to 0 between 0.6 and 4.9 s.

### Phase 2: Book body and table

> Build the table, the right board and page block, the cover group with its pivot at the gutter, and the edge strips, all in the design units of §2 converted to meters with S = 0.0005. Use placeholder materials. Animate `cover.rotation.z = −φ`.

**Check:** closed, the cover sits exactly on the right block; open, it lies flat to the left. No gaps or z-fighting at the gutter, head, tail or fore-edge at any t.

### Phase 3: V-fold mechanics with placeholder art

> Implement `foldBasis()` (§3.1) and the two-halves-per-piece placement (§3.2), using the layer table in §3.3 with solid-colour placeholder cards. Add unit tests:
> 1. c ⟂ a and c ⟂ b for 200 φ samples.
> 2. All fit rules from §3.3.
> 3. No intersection between any two pieces' half-planes at 200 φ samples (segment–triangle tests on the 4 corners of every half).

**Check:** the tests pass. A frame sweep at 30 fps from 0.6 to 5 s shows no penetration through pages, cover or other pieces.

### Phase 4: Assets and materials

> Load `manifest.json`, validate aspect ratios, and apply the §6 materials, including paper normal, roughness and detail maps with a random offset per piece, the alpha-tested cut-outs with `customDistanceMaterial`, card backs, and the cover's foil metalness and emboss normals.

**Check:** close-ups at 4K show paper tooth on every piece, debossed foil catching highlights, and no visible texture repeats.

### Phase 5: Lighting

> Add the two candle `PointLight`s, wax candle meshes, flame flipbook sprites, flicker (§7.2), the PMREM environment, shadows, emissive ramps and twinkle. Tune exposure and intensities against the falloff target in §7.1.

**Check:** at t = 8 s, both V-fold halves of the banner are readable. Cut-out shadows fall away from each candle. The table shows warm pools fading to black. The flames flicker visibly but subtly.

### Phase 6: Camera and post

> Implement the camera orbit (§4.2) with sway, then the DOF, bloom, vignette, grain and letterbox (§7.5). Match the `reference/` framings.

**Check:** side-by-side with `reference/frame-8s.png`, the composition matches within about 3 % of the frame.

### Phase 7: Particles and audio

> Port the sparkle burst, motes and fireworks (§7.6). Port `score()`, `rustle()`, `flap()` and `sfx()` from the prototype exactly (§8), with a swappable `music.wav`.

**Check:** the boom and sparkle land together at 4.85–4.9 s, the G-major resolution and first firework both land at 18.6 s, and replay works cleanly mid-play.

### Phase 8: Devices and performance

> Add the quality tiers (§9), KTX2 textures and a loading progress bar.

**Check:** 60 fps on a recent laptop, ≥ 30 fps on an iPhone 13-class phone, and loading under the §9 budgets.

### Phase 9: Export

> Build the render mode and scripts (§10), and export the 4K, 1080p and loop MP4s.

**Check:** each MP4 plays on the church media PC (ProPresenter / VLC) with the audio in sync.

---

## 12. QA checklist (run before every hand-off)

- [ ] **Clipping:** frame sweep 0.6–5.0 s at 60 fps; step through manually at 0.25× around 3.0–4.9 s.
- [ ] **Crease:** every piece folds on its centre line, and nothing important sits on the crease.
- [ ] **Base strips:** every piece meets the page along its whole bottom edge, with no floating hinges.
- [ ] **Folded state:** at t = 1.0 s with the cover slightly lifted, the folded pieces are visible between the pages and lie flat, and the card backs show.
- [ ] **Readability:** the banner title is legible at t = 8 s on a 1080p projector viewed from the back row.
- [ ] **Lighting:** no surface brighter than the flames, and blacks hold detail in the table's light pools.
- [ ] **Audio:** no clicks on replay, and it plays with the iOS silent switch on.
- [ ] **Reduced motion:** respected.
- [ ] **Accessibility:** controls are 44 px, focus-visible, with ARIA labels.
- [ ] **Fonts:** licences recorded in `CREDITS.md` (all OFL), with asset sources and photo credits.

---

## 13. Reference prototype map

`reference-prototype.html` is a single file with these entry points:

| Prototype function | What to port |
|---|---|
| `fold(phi)` | V-fold placement, per-half lighting and cast shadows. Re-derive the cross products in Three.js axes (§3.1); the prototype's CSS axes have the opposite handedness. |
| `lightAt(P, N)` | The falloff model the lighting is tuned against (§7.1) |
| `pose(t, clk)` | Cover angle, camera curves, candle billboards and flicker, glint sweep, flare |
| `coverCanvas()` | Emboss recipe (height layers, lighting, foil); use it to author `cover_height.png` |
| `paperTiles()` / `paperize()` | Paper look (tooth, fibres, formation, ink mottle, cockle); use it to judge the scanned paper maps |
| `candleCanvas()` / `flameSvg()` | Candle and flame look |
| `score()`, `rustle()`, `flap()`, `sfx()` | Audio, to port as-is |
| `window.__seek(t)` | Test hook: jump the clock to t seconds |

---

## 14. Open decisions for Mark

1. **Church art:** a generic chapel, or traced from your building or a Heritage Park landmark (recommended)?
2. **Music:** keep the generative music box, or record the worship team?
3. **End card:** add the event date, time and place? Supply the real details.
4. **Extra piece:** a front-row pull-tab or a second spread (for example, a nativity) for a longer cut?
