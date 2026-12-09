// Outline helpers for lab-style contours: points {x, y, on, cubic}.
// Off-curve points are quadratic (TrueType, implied on-points between two offs) unless `cubic` is set
// (cubic offs always come in pairs between two on-points, as written by arcQ/arcS).

// → [{ start:[x,y], segs:[ {t:'L', p}, {t:'Q', c, p}, {t:'C', c1, c2, p} ] }]
export function segments(c) {
  const n = c.length;
  const at = i => c[((i % n) + n) % n];
  const mid = (a, b) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, on: true });
  let s = c.findIndex(q => q.on), first;
  if (s === -1) { first = mid(c[n - 1], c[0]); s = 0; } else { first = c[s]; s++; }
  const P = q => [q.x, q.y];
  const segs = [];
  for (let k = 0; k < n; k++) {
    const cur = at(s + k);
    if (cur.on) { segs.push({ t: 'L', p: P(cur) }); continue; }
    if (cur.cubic) { segs.push({ t: 'C', c1: P(cur), c2: P(at(s + k + 1)), p: P(at(s + k + 2)) }); k += 2; continue; }
    const nx = at(s + k + 1);
    segs.push({ t: 'Q', c: P(cur), p: P(nx.on ? nx : mid(cur, nx)) });
    if (nx.on) k++;
  }
  // the loop may end exactly on the start point (closing line) — drop a zero-length closing line
  const last = segs[segs.length - 1];
  if (last && last.t === 'L' && last.p[0] === first.x && last.p[1] === first.y) segs.pop();
  return { start: P(first), segs };
}

export function flatten(c, steps = 24) {
  const { start, segs } = segments(c);
  const out = [start];
  let p0 = start;
  for (const s of segs) {
    if (s.t === 'L') out.push(s.p);
    else for (let i = 1; i <= steps; i++) {
      const t = i / steps, u = 1 - t;
      if (s.t === 'Q') out.push([u * u * p0[0] + 2 * u * t * s.c[0] + t * t * s.p[0], u * u * p0[1] + 2 * u * t * s.c[1] + t * t * s.p[1]]);
      else out.push([u * u * u * p0[0] + 3 * u * u * t * s.c1[0] + 3 * u * t * t * s.c2[0] + t * t * t * s.p[0], u * u * u * p0[1] + 3 * u * u * t * s.c1[1] + 3 * u * t * t * s.c2[1] + t * t * t * s.p[1]]);
    }
    p0 = s.p;
  }
  return out;
}

// filled intervals along a vertical line x (nonzero winding) → [[y0, y1], ...] bottom to top
export function vruns(contours, x) {
  const hits = [];
  for (const c of contours) {
    const pl = flatten(c, 64);
    for (let i = 0; i < pl.length; i++) {
      const a = pl[i], b = pl[(i + 1) % pl.length];
      if ((a[0] <= x) === (b[0] <= x)) continue;
      const t = (x - a[0]) / (b[0] - a[0]);
      hits.push([a[1] + t * (b[1] - a[1]), b[0] > a[0] ? 1 : -1]);
    }
  }
  hits.sort((p, q) => p[0] - q[0]);
  const runs = []; let w = 0, y0 = null;
  for (const [y, d] of hits) { const was = w; w += d; if (!was && w) y0 = y; if (was && !w) runs.push([y0, y]); }
  return runs;
}
export function hruns(contours, y) {
  const sw = contours.map(c => c.map(q => ({ ...q, x: q.y, y: q.x })));
  return vruns(sw, y);
}
