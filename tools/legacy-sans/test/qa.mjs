// Geometry QA on the final fonts (build/final-*.json from check_fonts.py) and on the engine output.
//  1. self-intersections left after overlap removal (flattened outlines, every segment pair)
//  2. contour direction: CFF outer = counter-clockwise, TrueType outer = clockwise; counters opposite
//  3. near-horizontal / near-vertical on-on lines off by 0.05–4 units (the lab's QA rule)
// Usage: node test/qa.mjs   (exit 1 on 1 or 2; 3 is reported with the known exceptions)
import { readFileSync, readdirSync, writeFileSync, mkdirSync } from 'node:fs';

const here = new URL('..', import.meta.url).pathname;
const KNOWN = { exclam: 'taper (by design)', G: 'crossbar end collapses at Thin (open item)', registered: 'R leg slant, 4u over 43u in the 200 master (by design)' };

function contoursOf(ops) {
  const cs = []; let cur = null, p0 = null;
  for (const [op, args] of ops) {
    if (op === 'moveTo') { cur = { start: args[0], segs: [] }; p0 = args[0]; cs.push(cur); }
    else if (op === 'lineTo') { cur.segs.push({ t: 'L', from: p0, p: args[0] }); p0 = args[0]; }
    else if (op === 'curveTo') { cur.segs.push({ t: 'C', from: p0, c: args.slice(0, 2), p: args[2] }); p0 = args[2]; }
    else if (op === 'qCurveTo') {
      // TrueType: offs with implied on-points; last arg is the on-point (or null for all-off loops)
      const pts = args.slice(); let end = pts.pop();
      if (end === null) { // all-off-curve TrueType loop: starts and ends at the implied point between last and first off
        end = [(pts.at(-1)[0] + pts[0][0]) / 2, (pts.at(-1)[1] + pts[0][1]) / 2];
        cur = { start: end, segs: [] }; cs.push(cur); p0 = end; pts.push(pts[0]);
        pts.push(null); pts.pop();
        let a = end;
        for (let i = 0; i < pts.length - 1; i++) {
          const nxt = i === pts.length - 2 ? end : [(pts[i][0] + pts[i + 1][0]) / 2, (pts[i][1] + pts[i + 1][1]) / 2];
          cur.segs.push({ t: 'Q', from: a, c: [pts[i]], p: nxt }); a = nxt;
        }
        continue;
      }
      let a = p0;
      for (let i = 0; i < pts.length; i++) {
        const nxt = i === pts.length - 1 ? end : [(pts[i][0] + pts[i + 1][0]) / 2, (pts[i][1] + pts[i + 1][1]) / 2];
        cur.segs.push({ t: 'Q', from: a, c: [pts[i]], p: nxt }); a = nxt;
      }
      p0 = end;
    } else if (op === 'closePath' || op === 'endPath') {
      if (p0 && (p0[0] !== cur.start[0] || p0[1] !== cur.start[1])) cur.segs.push({ t: 'L', from: p0, p: cur.start, closing: true });
    }
  }
  return cs;
}
function flat(c, steps = 12) {
  const pts = [c.start];
  for (const s of c.segs) {
    if (s.t === 'L') { pts.push(s.p); continue; }
    for (let i = 1; i <= steps; i++) {
      const t = i / steps, u = 1 - t, a = s.from, p = s.p;
      if (s.t === 'Q') { const q = s.c[0]; pts.push([u * u * a[0] + 2 * u * t * q[0] + t * t * p[0], u * u * a[1] + 2 * u * t * q[1] + t * t * p[1]]); }
      else { const [c1, c2] = s.c; pts.push([u ** 3 * a[0] + 3 * u * u * t * c1[0] + 3 * u * t * t * c2[0] + t ** 3 * p[0], u ** 3 * a[1] + 3 * u * u * t * c1[1] + 3 * u * t * t * c2[1] + t ** 3 * p[1]]); }
    }
  }
  if (pts.length > 1) { const a = pts[0], b = pts.at(-1); if (a[0] === b[0] && a[1] === b[1]) pts.pop(); }
  return pts;
}
const areaOf = pl => pl.reduce((s, p, i) => { const q = pl[(i + 1) % pl.length]; return s + p[0] * q[1] - q[0] * p[1]; }, 0) / 2;
const inside = (pt, pl) => { let c = false; for (let i = 0, j = pl.length - 1; i < pl.length; j = i++) { const a = pl[i], b = pl[j]; if ((a[1] > pt[1]) !== (b[1] > pt[1]) && pt[0] < (b[0] - a[0]) * (pt[1] - a[1]) / (b[1] - a[1]) + a[0]) c = !c; } return c; };
function crosses(a, b, c, d) {
  const o = (p, q, r) => (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]);
  const d1 = o(c, d, a), d2 = o(c, d, b), d3 = o(a, b, c), d4 = o(a, b, d);
  return ((d1 > 0 && d2 < 0) || (d1 < 0 && d2 > 0)) && ((d3 > 0 && d4 < 0) || (d3 < 0 && d4 > 0));
}
function selfIntersections(pls) {
  const segs = [];
  pls.forEach((pl, ci) => pl.forEach((p, i) => { const q = pl[(i + 1) % pl.length]; segs.push({ ci, i, n: pl.length, a: p, b: q, x0: Math.min(p[0], q[0]), x1: Math.max(p[0], q[0]), y0: Math.min(p[1], q[1]), y1: Math.max(p[1], q[1]) }); }));
  segs.sort((s, t) => s.x0 - t.x0);
  const hits = [];
  for (let i = 0; i < segs.length; i++) for (let j = i + 1; j < segs.length && segs[j].x0 <= segs[i].x1; j++) {
    const s = segs[i], t = segs[j];
    if (s.y1 < t.y0 || t.y1 < s.y0) continue;
    if (s.ci === t.ci && (Math.abs(s.i - t.i) <= 1 || Math.abs(s.i - t.i) === s.n - 1)) continue;
    if (crosses(s.a, s.b, t.a, t.b)) hits.push([s.a.map(v => +v.toFixed(1)), t.a.map(v => +v.toFixed(1))]);
  }
  return hits;
}
const nearAxis = (a, b) => { const dx = Math.abs(a[0] - b[0]), dy = Math.abs(a[1] - b[1]); return (dy > 0.05 && dy < 4 && dx > dy * 5) || (dx > 0.05 && dx < 4 && dy > dx * 5); };

let hardFail = 0;
const report = [];
const log = s => { console.log(s); report.push(s); };
for (const fn of readdirSync(here + 'build').filter(f => f.startsWith('final-')).sort()) {
  const F = JSON.parse(readFileSync(here + 'build/' + fn, 'utf8'));
  const outerSign = F.outline === 'CFF' ? 1 : -1;
  let inter = [], dir = [], axis = [], kInter = [], kDir = [];
  // Hangul (uniXXXX ≥ U+3000) is Pretendard's outline, scaled: report it on its own line, skip the Latin near-axis rule
  const isKR = name => /^uni[0-9A-F]{4}$/.test(name) && parseInt(name.slice(3), 16) >= 0x3000;
  for (const [name, g] of Object.entries(F.glyphs)) {
    const cs = contoursOf(g.ops); if (!cs.length) continue;
    if (isKR(name)) {
      const pls = cs.map(c => flat(c));
      const x = selfIntersections(pls); if (x.length) kInter.push(name);
      pls.forEach((pl, i) => {
        const depth = pls.filter((o, j) => j !== i && inside(pl[0], o)).length;
        if (Math.sign(areaOf(pl)) !== (depth % 2 === 0 ? outerSign : -outerSign)) kDir.push(`${name}#${i}`);
      });
      continue;
    }
    const pls = cs.map(c => flat(c));
    const x = selfIntersections(pls); if (x.length) inter.push(`${name} (${x.length}: ${JSON.stringify(x.slice(0, 2))})`);
    pls.forEach((pl, i) => {
      const depth = pls.filter((o, j) => j !== i && inside(pl[0], o)).length;
      const want = depth % 2 === 0 ? outerSign : -outerSign;
      if (Math.sign(areaOf(pl)) !== want) dir.push(`${name}#${i}`);
    });
    for (const c of cs) for (const s of c.segs) if (s.t === 'L' && nearAxis(s.from, s.p)) axis.push(`${name} ${JSON.stringify(s.from)}→${JSON.stringify(s.p)}`);
  }
  hardFail += inter.length + dir.length;
  log(`${F.file} (${F.outline}) Hangul: self-intersections ${kInter.length}${kInter.length ? ' → ' + kInter.join(' ') : ''} · direction flags ${kDir.length}${kDir.length ? ' → ' + kDir.join(' ') : ''} (sub-unit slivers / touching contours from rounding Pretendard ×0.45; checked by rendering)`);
  log(`${F.file} (${F.outline}): self-intersections ${inter.length}${inter.length ? ' → ' + inter.join('; ') : ''} · wrong direction ${dir.length}${dir.length ? ' → ' + dir.join(' ') : ''} · near-axis lines ${axis.length}${axis.length ? ' → ' + axis.join('; ') : ''}`);
}
// engine output (before overlap removal / rounding), the lab's own QA
for (const style of ['Thin', 'Light', 'SemiBold']) {
  const G = JSON.parse(readFileSync(here + `build/glyphs-${style}.json`, 'utf8'));
  const bad = [];
  for (const [name, g] of Object.entries(G.glyphs)) for (const c of g.contours) c.forEach((q, i) => {
    const r = c[(i + 1) % c.length];
    if (q[2] && r[2] && nearAxis(q, r)) bad.push(`${name}${KNOWN[name] ? '*' : ''} (${q[0].toFixed(1)},${q[1].toFixed(1)})→(${r[0].toFixed(1)},${r[1].toFixed(1)})`);
  });
  log(`engine ${style}: near-axis on-on segments ${bad.length}${bad.length ? ' → ' + bad.join('; ') : ''}`);
}
log(`known exceptions (*): ${Object.entries(KNOWN).map(([k, v]) => `${k} = ${v}`).join(', ')}`);
mkdirSync(here + 'reports', { recursive: true });
writeFileSync(here + 'reports/qa.txt', report.join('\n') + '\n');
process.exit(hardFail ? 1 : 0);
