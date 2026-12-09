# legacy Sans — build

Three static fonts (Thin 100, Light 300, SemiBold 600) built from the rules in the type lab.
They are derived from Overused Grotesk (OFL), and `e c g y` are rebuilt from one shared ellipse.
Design notes: `docs/superpowers/specs/2026-12-09-legacy-sans-design.md`.

```bash
node tools/legacy-sans/build.mjs            # everything, with checks (~5 s after the first run)
node tools/legacy-sans/build.mjs --no-check # fonts only
```

The first run creates `tools/legacy-sans/.venv` and installs `requirements.txt` there
(fontTools, brotli, skia-pathops, opentype-sanitizer, uharfbuzz). It needs Node ≥ 18 and `python3`.
Builds are byte-identical, because the timestamps are fixed.

Output: `fonts/legacySans-{Thin,Light,SemiBold}.{otf,woff2}` and `fonts/OFL.txt`.
Specimen: `specimen.html`. Serve the folder (`python3 -m http.server` in `tools/legacy-sans`) and open it.

## Pipeline

| step | file | what it does |
|---|---|---|
| extract | `src/extract.py` | Instantiates `public/fonts/OverusedGrotesk-VF.woff2` at 200…900 and writes `data/og-outlines.json`. The shape is the same as the lab's `og-outlines.json`, and the 94 ASCII glyphs are byte-identical to it. It adds the 14 extra characters plus space/NBSP, glyph names, source metrics and names, and flattened `kern` pairs (latn `kern` lookups) at 200/300/600. |
| engine | `src/engine.mjs` | The lab's glyph math (`metrics`, `arcQ`, `arcS`, `BUILD.c/e/y`, `roundBowl`, `glyph()`), copied verbatim from `type-lab-v21.html`. Each change is marked `[port]`. |
| params | `src/params.mjs` | Parameters per weight. `yW: 'auto'` and `gNotch: 'auto'` are derived numerically (see below). |
| glyphs | `src/glyphs.mjs` | Runs the engine for every character and the `.alt` set → `build/glyphs-<Style>.json`, plus `reports/params.json`. |
| fonts | `src/make_fonts.py` | Removes overlaps with skia-pathops, rounds to the grid, then simplifies again (so rounding can't leave spikes), then builds with FontBuilder. OTF = CFF (cubic). woff2 = TrueType (cu2qu, max error 1u). Kerning and `ss01` are written with feaLib. |
| checks | `test/verify-port.mjs` | The engine with the lab's settings must equal the lab's `glyph()` point for point. The reference is `test/lab-v21-thin-dump.json`, evaluated in the lab page. |
| | `test/check_fonts.py` | Opens each output with fontTools, decompiles every table and outline, runs ots-sanitize and checks cmap coverage. Dumps the final outlines for QA. |
| | `test/check_kern.py` | HarfBuzz, over all 108×108 pairs: the extracted kern equals Overused shaped, and the built font applies exactly that. |
| | `test/qa.mjs` | Self-intersections, contour direction and near-axis lines on the final fonts. Also the lab's near-axis rule on the engine output. Writes `reports/qa.txt`. |

### Port changes (`[port]` in `src/engine.mjs`)

The defaults (`EXT_DEF`) reproduce the lab exactly, which is what `verify-port.mjs` checks.

- `wFolSet` — the lab widens **every** non-g Overused glyph by `eRound/0.878` (×1.036) when `wF` is on. The spec says only `a·y`. Production uses `'ay'`. Thin `l e g a c y` (and `I |`) stay identical to the lab. The other 86 glyphs come out up to 3.6 % narrower (closer to Overused), e.g. `0` is 15u narrower.
- `sbMaster` — which Overused master supplies the sidebearings (the lab always used 200).
- `yWSet` — which glyphs get the `yW` horizontal correction: `'all'` (lab), or a string of characters.
- `gNotch` — on the stem side, the bowl's outline reaches `counter + gNotch × stem` (the lab = 1, a full ellipse). Used by `g` and by the `b d p q` alts.
- `.alt` glyphs (font names `o.ss01 b.ss01 d.ss01 p.ss01 q.ss01`, feature `ss01`):
  - `o.alt` is e's ellipse, closed.
  - `b/d/p/q.alt` keep the Overused stem (same `glyph()` path) and take e's ellipse as the bowl. The bowl is joined like `gJoin`: the counter edge sits on the stem's inner edge.

## Parameters per weight

Every weight uses `.superpowers/legacy-sans-thin-v1.json` `params`, plus `wFolSet: 'ay'`. Differences:

| | Thin | Light | SemiBold |
|---|---|---|---|
| usWeightClass | 100 | 300 | 600 |
| stem | 40 (≈ Overused 145, extrapolated) | 71 (= Overused 300) | 131 (= Overused 600) |
| spacing × sidebearing master | 1.12 × 200 | 1.0 × 300 | 1.0 × 600 |
| space | 223 | 199 | 199 |
| h (built horizontals, `hMatch` on) | 40.0 | 64.1 | 110.6 |
| yW · scope | 0.92 · all (decided) | 1.1334 · `a` only | 1.2592 · `a` only |
| a top / bar after yW | 39.8 / 40.3 | 67.2 / 61.0 | 120.3 / 100.8 |
| gNotch | 1 (lab, decided) | 0.4848 | 0.2955 |
| kerning from | Overused 200 | Overused 300 | Overused 600 |

**yW** — the method is the one that found Thin's 0.92. Measure `a`'s top and bar thickness: the two highest vertical runs at 40/45/50 % of its width. Bisect `yW` until their mean equals `h`. For Thin this gives 0.916, which confirms the 0.92.
At Light/SemiBold the derived value is applied to `a` only. Applied to every glyph, it makes horizontals heavier than stems. At SemiBold that means `t` crossbar 146, `n` arch 155 and `E` arms 154 against stem 131. That breaks "uppercase, digits, punctuation follow Overused".
To compare, set `yWSet: 'all'` in `src/params.mjs`.

**gNotch** — in Overused `g` (and `b d p q`), the bowl reaches only 33–43u past the counter into the stem at every weight: 34.4u at 300 and 38.7u at 600. That is 0.485 and 0.296 of the stem.
With the lab's full ellipse (1.0), the SemiBold `g` clots at the bowl/stem joins. With the measured value, it opens up like Overused 600. Thin keeps 1 (decided). Overused extrapolated to stem 40 would be 0.806.

## Font data

- Family `legacy Sans`. Name IDs 16/17 are `legacy Sans` / style, and IDs 1/2 are `legacy Sans <Style>` / `Regular`. PostScript `legacySans-<Style>`. Version 0.100.
- Copyright: `Copyright (c) 2023-2026, Bao Nguyen (RandomMaerks) (rmforbusiness@gmail.com); legacy Sans modifications (c) 2026 leechan`. The first part is the Overused name-table string.
- License: OFL 1.1 (name IDs 13/14). `fonts/OFL.txt` is Overused's OFL text with the modification line added. Overused declares no Reserved Font Name.
- UPM 1000. Metrics come from Overused: hhea 1000/−350/0, typo 900/−250/100 with USE_TYPO_METRICS, win 957/277, xHeight 500, capHeight 650.
- 116 glyphs: `.notdef`, 110 cmap entries (ASCII 95 + `‘ ’ “ ” – — … • · © ® ™ ° ×` + NBSP), and 5 `.ss01` alts.
- Kerning is copied unchanged from the nearest Overused instance: 2623 / 2729 / 2729 pairs, with no pairs dropped (all glyphs exist). The `.ss01` glyphs reuse their base letter's pairs.
- Unhinted. `gasp` is set to smooth at all sizes.

## QA (last run, `reports/qa.txt`)

- ots-sanitize passes for all six files. fontTools decompiles everything. cmap covers the set.
- Self-intersections: 0. Wrong contour direction: 0. Checked for all six files.
- Near-axis lines (0.05–4u off over ≥5× length): Light and SemiBold have 0. Thin has three, all known:
  - `!` taper (by design)
  - `G` crossbar end (open, see below)
  - `®` R-leg slant (already 4u over 43u in the 200 master)
- Kerning: 0 mismatches over 11,664 pairs per weight.

## Open

1. **o b d p q** — Overused (default) or the legacy ellipse (`ss01`)? The specimen shows both.
2. **e bar at Light/SemiBold** — `eBarT` 0.946 is Thin's value, which matches Overused 200's e bar/top ratio (47/50). Overused's own ratio falls to 0.89 at 300 and 0.82 at 600. So the SemiBold e bar is 104.6, against 83.6 in Overused e, and the eye looks small. Matching Overused would take per-weight `eBarT` ≈ 0.89 / 0.82.
3. **yW scope** at Light/SemiBold: `a` only (current), or all glyphs (lab rule, heavy horizontals). The Light `a` now has a heavier top than Overused a at 300 (67 vs 61).
4. **Kerning around the rebuilt letters** — the values were copied, not refit. 300 (Thin) / 318 (Light, SemiBold) pairs involve `e c g y`; they are listed in `reports/kern-rebuilt-<Style>.txt`.
   - e/c/g are rounder (wider) than Overused and y is redrawn, so pairs like `T e`, `V e`, `r g`, `A y` need a look.
   - Thin's kern values are not scaled for its 1.12 spacing.
   - The `.ss01` glyphs inherit the base letter's kerning.
5. **Spacing** for Light/SemiBold: Overused sidebearings ×1.0 (spec open item).
6. **Thin G** crossbar end flattens (source angle 9u over 48u collapses when extrapolated).
7. **Thin g notch**: kept at the lab's 1.0. Overused-matched would be 0.81.
