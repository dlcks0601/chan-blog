// Port check: the engine with the lab's own settings must reproduce the lab's glyph() point for point.
// Reference: test/lab-v21-thin-dump.json = glyph(ch, {...DEF, ...thin params}, {}) evaluated in type-lab-v21.html.
// Usage: node test/verify-port.mjs
import { readFileSync } from 'node:fs';
import { setData, glyph, DEF, EXT_DEF } from '../src/engine.mjs';

const here = new URL('.', import.meta.url).pathname;
const ref = JSON.parse(readFileSync(here + 'lab-v21-thin-dump.json', 'utf8'));
setData(JSON.parse(readFileSync(here + '../data/og-outlines.json', 'utf8')));
const p = { ...DEF, ...EXT_DEF, ...ref.params }; // EXT_DEF = lab behaviour (wFolSet 'lab', sbMaster 200, gNotch 1)

let worst = 0, bad = [];
for (const [ch, r] of Object.entries(ref.glyphs)) {
  const g = glyph(ch, p, {});
  const a = g.contours.map(c => c.map(q => [q.x, q.y, q.on ? 1 : 0, q.cubic ? 1 : 0]));
  let ok = a.length === r.contours.length && Math.abs(g.adv - r.adv) < 1e-9;
  if (ok) a.forEach((c, i) => {
    if (c.length !== r.contours[i].length) { ok = false; return; }
    c.forEach((q, j) => {
      const s = r.contours[i][j], d = Math.max(Math.abs(q[0] - s[0]), Math.abs(q[1] - s[1]));
      worst = Math.max(worst, d);
      if (d > 1e-9 || q[2] !== s[2] || q[3] !== s[3]) ok = false;
    });
  });
  if (!ok) bad.push(ch);
}
const req = [...new Set('legacyabcdefghijklmnopqrstuvwxyz')];
const reqBad = req.filter(ch => bad.includes(ch) || !ref.glyphs[ch]);
console.log(`port check: ${Object.keys(ref.glyphs).length} glyphs compared, ${bad.length} differ, max |Δ| ${worst.toExponential(2)}`);
console.log(`required set (legacy + a–z, ${req.length} glyphs): ${reqBad.length ? 'FAIL ' + reqBad.join(' ') : 'identical'}`);
if (bad.length) console.log('differ:', bad.join(' '));
process.exit(reqBad.length || bad.length ? 1 : 0);
