// Per-weight parameters for legacy Sans.
// Thin = the decided lab parameters (.superpowers/legacy-sans-thin-v1.json), unchanged.
// Light / SemiBold = Thin's parameters except: stem, spacing (1.0 from the nearest Overused master),
// yW (re-derived from Overused `a`), gNotch (measured from Overused g). 'auto' values are derived in derive().
import { readFileSync } from 'node:fs';
import { DEF, EXT_DEF, glyph, metrics, getData, stemToW } from './engine.mjs';
import { vruns } from './outline.mjs';

const root = new URL('../../../', import.meta.url).pathname; // repo root
export const THIN_JSON = root + '.superpowers/legacy-sans-thin-v1.json';
const thin = JSON.parse(readFileSync(THIN_JSON, 'utf8')).params;

// Port-only settings shared by every weight (the lab's defaults are in EXT_DEF):
//   wFolSet 'ay' — width follow only for a·y, as the spec says (the lab widened every non-g glyph).
const COMMON = { wFolSet: 'ay' };

export const STYLES = {
  Thin: {
    weightClass: 100,
    p: { ...thin, ...COMMON, sbMaster: 200, yWSet: 'all', gNotch: 1 },
  },
  Light: {
    weightClass: 300,
    p: { ...thin, ...COMMON, stem: 71, spacing: 1.0, sbMaster: 300, yW: 'auto', yWSet: 'a', gNotch: 'auto' },
  },
  SemiBold: {
    weightClass: 600,
    p: { ...thin, ...COMMON, stem: 131, spacing: 1.0, sbMaster: 600, yW: 'auto', yWSet: 'a', gNotch: 'auto' },
  },
};

// ── derivations ──
// a's top and bar thickness: vertical runs through the middle of a (40–50 % of its width), the two highest runs.
export function aHorizontals(p) {
  const g = glyph('a', p, {});
  const xs = g.contours.flat().map(q => q.x), L = Math.min(...xs), R = Math.max(...xs);
  const r = [0.4, 0.45, 0.5].map(f => vruns(g.contours, L + (R - L) * f).map(([a, b]) => b - a));
  const m = v => v.reduce((a, b) => a + b) / v.length;
  return { top: m(r.map(x => x.at(-1))), bar: m(r.map(x => x.at(-2))) };
}
// yW so that mean(a top, a bar) = h (the built letters' horizontal thickness). Bisection.
export function solveYW(p) {
  const h = metrics(p).h;
  let lo = 0.5, hi = 2.0;
  for (let i = 0; i < 50; i++) {
    const m = (lo + hi) / 2, { top, bar } = aHorizontals({ ...p, yW: m });
    if ((top + bar) / 2 < h) lo = m; else hi = m;
  }
  return +((lo + hi) / 2).toFixed(4);
}
// Overused g: how far the bowl outline reaches past the counter into the stem, as a share of the stem.
// Measured in the source masters and interpolated at the weight of `stem`.
export function overusedNotch(stem) {
  const D = getData(), g = D.glyphs.g, w = stemToW(stem);
  const at = m => {
    const P = g.pts[m], cs = []; let s = 0;
    for (const e of g.end) { cs.push(P.slice(s, e + 1)); s = e + 1; }
    const bx = cs.map(c => ({ x0: Math.min(...c.map(q => q[0])), x1: Math.max(...c.map(q => q[0])), y0: Math.min(...c.map(q => q[1])) }));
    const ti = bx.findIndex(b => b.y0 < -50), rest = [0, 1, 2].filter(i => i !== ti);
    const [o, i] = (bx[rest[0]].x1 - bx[rest[0]].x0) > (bx[rest[1]].x1 - bx[rest[1]].x0) ? rest : [rest[1], rest[0]];
    return bx[o].x1 - bx[i].x1; // bowl outer right − counter right (counter right = stem left)
  };
  const W = D.weights;
  let i = W.findIndex(x => x >= w); if (i <= 0) i = 1; if (w > W.at(-1)) i = W.length - 1;
  const t = (w - W[i - 1]) / (W[i] - W[i - 1]);
  const near = at(W[i - 1]) + (at(W[i]) - at(W[i - 1])) * t;
  return { near, ratio: +(near / stem).toFixed(4) };
}

export function resolve(style) {
  const base = { ...DEF, ...EXT_DEF, ...STYLES[style].p };
  const notes = {};
  if (base.yW === 'auto') { base.yW = solveYW({ ...base, yW: 1 }); notes.yW = 'derived: mean(a top, a bar) = h'; }
  if (base.gNotch === 'auto') { const n = overusedNotch(base.stem); base.gNotch = n.ratio; notes.gNotch = `Overused g: bowl reaches ${n.near.toFixed(1)}u past the counter = ${n.ratio} × stem`; }
  const m = metrics(base), ah = aHorizontals(base);
  const derived = { h: +m.h.toFixed(2), eBar: +(m.h * base.eBarT).toFixed(2), aTop: +ah.top.toFixed(2), aBar: +ah.bar.toFixed(2), weightEquivalent: Math.round(stemToW(base.stem)), overusedNotchHere: overusedNotch(base.stem) };
  return { p: base, notes, derived, weightClass: STYLES[style].weightClass };
}
