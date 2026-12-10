// Generate every glyph of every style with the engine → build/glyphs-<Style>.json (input for make_fonts.py).
// Usage: node src/glyphs.mjs
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { setData, glyph } from './engine.mjs';
import { STYLES, resolve } from './params.mjs';
import { cGap, closeC } from './caps.mjs';

const here = new URL('..', import.meta.url).pathname;
const D = JSON.parse(readFileSync(here + 'data/og-outlines.json', 'utf8'));
setData(D);
mkdirSync(here + 'build', { recursive: true });

const EXTRA = '\u2018\u2019\u201c\u201d\u2013\u2014\u2026\u2022\u00b7\u00a9\u00ae\u2122\u00b0\u00d7';
export const CHARS = [...Array.from({ length: 0x7f - 0x21 }, (_, i) => String.fromCharCode(0x21 + i)), ...EXTRA];
export const ALTS = ['o', 'b', 'd', 'p', 'q'];
const r4 = v => Math.round(v * 1e4) / 1e4;
const pack = c => c.map(q => [r4(q.x), r4(q.y), q.on ? 1 : 0, q.cubic ? 1 : 0]);

const report = {};
for (const style of Object.keys(STYLES)) {
  const { p, notes, derived, weightClass } = resolve(style);
  const glyphs = {};
  for (const ch of CHARS) {
    let g = glyph(ch, p, {});
    if (ch === 'C') g = { ...closeC(g, p, cGap(p)), built: true }; // C의 틈 = c의 틈
    glyphs[D.names[ch]] = { unicode: ch.codePointAt(0), adv: Math.round(g.adv), built: g.built || ch === 'g', contours: g.contours.map(pack) };
  }
  for (const ch of ALTS) {
    const g = glyph(ch + '.alt', p, {});
    glyphs[ch + '.ss01'] = { unicode: null, adv: Math.round(g.adv), built: true, contours: g.contours.map(pack) };
  }
  // space / no-break space: Overused space of the sidebearing master × spacing (no outline)
  const sp = Math.round(D.space[p.sbMaster] * p.spacing * p.width);
  glyphs[D.names[' ']] = { unicode: 0x20, adv: sp, contours: [] };
  glyphs[D.names['\u00a0']] = { unicode: 0xa0, adv: Math.round(D.nbsp[p.sbMaster] * p.spacing * p.width), contours: [] };
  const out = { style, weightClass, p, notes, derived, glyphs };
  writeFileSync(here + `build/glyphs-${style}.json`, JSON.stringify(out));
  report[style] = { weightClass, params: p, notes, derived, space: sp };
  console.log(`${style}: ${Object.keys(glyphs).length} glyphs · stem ${p.stem} · yW ${p.yW} (${p.yWSet}) · spacing ${p.spacing} × master ${p.sbMaster} · gNotch ${p.gNotch} · h ${derived.h} · a top/bar ${derived.aTop}/${derived.aBar} · space ${sp}`);
}
mkdirSync(here + 'reports', { recursive: true });
writeFileSync(here + 'reports/params.json', JSON.stringify(report, null, 2) + '\n');
