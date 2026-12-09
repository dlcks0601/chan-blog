# legacy Sans — font build design

## Intent
legacy Sans is the brand typeface for legacy: an English-only grotesque derived from
Overused Grotesk (OFL), with a few round letters rebuilt from shared ellipse rules.
Korean stays on Pretendard. It should be usable on the site (replacing Overused) and for
brand work (wordmark, business card, specimens).

## Decided (with the user, 2026-12-09)
- Three static weights (approach A): **Thin** (stem 40, brand/display), **Light**
  (stem 71 = Overused 300, site body), **SemiBold** (stem 131 = Overused 600, emphasis).
  A variable font may come later once shapes are stable (approach B, not now).
- Thin parameters are final: `.superpowers/legacy-sans-thin-v1.json`
  (lab: `.superpowers/brainstorm/85844-1796800194/content/type-lab-v21.html`).
- Rebuilt glyphs: `e`, `c`, `g` (bowl + tail), `y`. Rules are in the JSON and the lab code
  (`BUILD.e/c/y`, `roundBowl`, `arcS`, `metrics`).
- Everything else comes from Overused outlines at the target stem, with:
  - straight segments that are straight in the 200 master stay straight
    (union of adjacent on-points sharing x or y);
  - joins offset by ≤2 units in the 200 master snap to the stem line;
  - `a`·`y` widths follow `e` (× eRound / 0.878), Overused horizontals matched to the
    built letters' horizontal thickness (`yW`).
- Uppercase, digits, punctuation follow Overused (grotesque) as closely as possible.
- Character set: ASCII 95 plus ‘ ’ “ ” – — … • · © ® ™ ° × and non-breaking space.

## Open (the user decides from a specimen; the build must make both easy to show)
- `o`, `b`, `d`, `p`, `q`: keep Overused, or use the legacy ellipse/bowl rules
  (same ellipse as `e`, bowl joined to stem like `g`). Default build: Overused.
- Light/SemiBold details of the rebuilt letters: horizontal contrast (from Overused `o`
  per weight), and how much the `g` bowl is notched where it meets the stem.
- Spacing for Light/SemiBold (Thin uses Overused 200 sidebearings × 1.12).
- `G` crossbar end flattens at Thin (source angle 9u over 48u collapses).

## Constraints
- OFL: derived font stays OFL, keeps Overused copyright, new family name "legacy Sans".
- No Higgsfield tools anywhere in this work.
- Site files (`src/`, `public/`) are not changed by the build; outputs go to
  `tools/legacy-sans/`.

## Approaches considered
- **A. Three static fonts from a script (chosen).** Per-weight corrections are easy.
- **B. One variable font.** One file, but every glyph must stay point-compatible across
  weights, which makes per-weight corrections hard. Later.
- Font editor (Glyphs/FontLab) sources: rejected for now; the rules live in code.
