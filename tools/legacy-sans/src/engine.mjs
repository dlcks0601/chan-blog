// legacy Sans engine — headless port of the type lab v21
// (.superpowers/brainstorm/85844-1796800194/content/type-lab-v21.html, <script>).
// The glyph math below is copied verbatim from the lab; every change is marked "[port]":
//   · D is set with setData() instead of fetch()
//   · wFolSet / sbMaster / gNotch parameters (defaults reproduce the lab exactly)
//   · .alt glyphs for o b d p q (legacy ellipse rules), see ALT_BUILD / altBowl at the end
// UI, DOM and drawing code are left out.

let D = null;
export function setData(json) { D = json; }
export const getData = () => D;

export const DEF = {
  stem: 40, spacing: 1.12, width: 1.0, xh: 500, tracking: 0,
  eOn: 'on', eRound: 1.0, eBar: 0.5, eAp: 34, eCut: 'h',
  cOn: 'on', cAp: 20,
  gOn: 'on', gScale: 1.0, gFit: 'free', hMatch: 'off', sqO: 0.552, sqI: 0.552, gJoin: 'off', gTail: 'orig', gWrap: 15, gLift: 0, gDepth: 180, gTailR: 0.7, gAxis: 'on', yW: 1, wF: 'off', eBarT: 1, gBowlW: 1,
  yOn: 'on', yRad: 72, yFoot: 26, yDepth: 193,
  iconStem: 64, iconTrack: 6, iconFit: 0.74,
  view: 'draft', grid: 'draft', ghost: 'off', ghostW: 200, theme: 'light',
};

// ── weight model (Overused Grotesk): stem = 51 + 0.2 (w − 200) ──
const stemToW = s => 200 + (s - 51) * 5;
const wToStem = w => 51 + (w - 200) * 0.2;
function bracket(W, w) {
  let i = W.findIndex(x => x >= w);
  if (w > W[W.length - 1]) i = W.length - 1; else if (i <= 0) i = 1;
  return [W[i - 1], W[i], (w - W[i - 1]) / (W[i] - W[i - 1])];
}

// ── shared metrics ──
function metrics(p) {
  const k = p.xh / 500, S = p.stem;
  // 가로획 두께: 맞춤(on)이면 Overused o의 가로/세로 획 비율을 같은 굵기로 연장해 쓴다 → a·g 가로획과 같은 규칙
  const w = stemToW(S), hR = (50 + 0.1558 * (w - 200)) / (52.5 + 0.2014 * (w - 200));
  return { k, S, h: p.hMatch === 'on' ? S * hR : S * 0.95, os: 10 * k, XH: p.xh };
}

// ── quadratic arc helpers (exact affine image of an 8-ths circle construction) ──
const on = (x, y) => ({ x, y, on: true }), off = (x, y) => ({ x, y, on: false });
const E = (cx, cy, a, b, t) => on(cx + a * Math.cos(t), cy + b * Math.sin(t));
// 타원 호 → 3차 베지어. 극점(0°·90°·180°·270°)마다 점을 둔다 — 폰트 제작의 '극점에 점' 규칙
function arcQ(cx, cy, a, b, t0, t1) {
  const H = Math.PI / 2, dir = Math.sign(t1 - t0) || 1;
  const cuts = [t0];
  let k = dir > 0 ? Math.floor(t0 / H + 1e-9) + 1 : Math.ceil(t0 / H - 1e-9) - 1;
  while (dir > 0 ? k * H < t1 - 1e-6 : k * H > t1 + 1e-6) { cuts.push(k * H); k += dir; }
  cuts.push(t1);
  const out = [E(cx, cy, a, b, t0)];
  for (let i = 0; i < cuts.length - 1; i++) {
    const u0 = cuts[i], u1 = cuts[i + 1], L = 4 / 3 * Math.tan((u1 - u0) / 4);
    const p0 = E(cx, cy, a, b, u0), p3 = E(cx, cy, a, b, u1);
    out.push({ x: p0.x - L * a * Math.sin(u0), y: p0.y + L * b * Math.cos(u0), on: false, cubic: true });
    out.push({ x: p3.x + L * a * Math.sin(u1), y: p3.y - L * b * Math.cos(u1), on: false, cubic: true });
    out.push(p3);
  }
  return out;
}
// 그로테스크 곡선: 사분원마다 3차 베지어 핸들 길이 k (정타원 0.552, Overused o 바깥 0.60 · 안 0.635).
// 부분 호는 같은 높이(y)에서 잘라 쓴다 — 끝·가로획 커팅이 높이로 정해지기 때문
function arcS(cx, cy, a, b, t0, t1, k) {
  if (Math.abs(k - 0.5523) < 0.002) return arcQ(cx, cy, a, b, t0, t1);
  const H = Math.PI / 2, dir = Math.sign(t1 - t0) || 1;
  const lo = Math.min(t0, t1), hi = Math.max(t0, t1);
  const cuts = [lo]; let q = Math.floor(lo / H + 1e-9) + 1;
  while (q * H < hi - 1e-6) { cuts.push(q * H); q++; }
  cuts.push(hi);
  const lerp = (p, r, t) => ({ x: p.x + (r.x - p.x) * t, y: p.y + (r.y - p.y) * t });
  const bez = (P, t) => { const a1 = lerp(P[0], P[1], t), b1 = lerp(P[1], P[2], t), c1 = lerp(P[2], P[3], t), a2 = lerp(a1, b1, t), b2 = lerp(b1, c1, t); return [a1, b1, c1, a2, b2, lerp(a2, b2, t)]; };
  const segs = [];
  for (let i = 0; i < cuts.length - 1; i++) {
    const u0 = cuts[i], u1 = cuts[i + 1], qi = Math.floor((u0 + u1) / 2 / H);
    const A = qi * H, B = (qi + 1) * H;
    const P0 = { x: cx + a * Math.cos(A), y: cy + b * Math.sin(A) }, P3 = { x: cx + a * Math.cos(B), y: cy + b * Math.sin(B) };
    const P = [P0, { x: P0.x - k * a * Math.sin(A), y: P0.y + k * b * Math.cos(A) }, { x: P3.x + k * a * Math.sin(B), y: P3.y - k * b * Math.cos(B) }, P3];
    // 경계(극점)는 그대로, 중간 각도는 같은 높이의 점을 찾는다
    const param = u => {
      if (Math.abs(u - A) < 1e-7) return 0; if (Math.abs(u - B) < 1e-7) return 1;
      const ty = cy + b * Math.sin(u); let l = 0, r = 1;
      const f = t => bez(P, t)[5].y - ty, s0 = f(0);
      for (let j = 0; j < 50; j++) { const m = (l + r) / 2; if ((f(m) > 0) === (s0 > 0)) l = m; else r = m; }
      return (l + r) / 2;
    };
    let s0 = param(u0), s1 = param(u1);
    // [s0,s1] 구간만 남긴다 (de Casteljau)
    let [a1, , c1, a2, b2, m] = bez(P, s1); let Q = [P[0], a1, a2, m];
    if (s0 > 0) { const t = s0 / s1; const [x1, y1, z1, x2, y2, mm] = bez(Q, t); Q = [mm, y2, z1, Q[3]]; }
    segs.push(Q);
  }
  if (dir < 0) { segs.reverse(); segs.forEach(Q => Q.reverse()); }
  const out = [{ ...segs[0][0], on: true }];
  for (const Q of segs) out.push({ ...Q[1], on: false, cubic: true }, { ...Q[2], on: false, cubic: true }, { ...Q[3], on: true });
  return out;
}
const cat = (...parts) => parts.reduce((acc, p) => acc.concat(acc.length && p.length && near(acc[acc.length - 1], p[0]) ? p.slice(1) : p), []);
const near = (a, b) => Math.abs(a.x - b.x) < 1e-6 && Math.abs(a.y - b.y) < 1e-6;
const asinC = v => Math.asin(Math.max(-1, Math.min(1, v)));
const acosC = v => Math.acos(Math.max(-1, Math.min(1, v)));

// ── constructed glyphs ──
const BUILD = {
  c(p) {
    const { S, h, os, XH } = metrics(p);
    const bO = XH / 2 + os, cy = XH / 2, aO = bO * p.eRound * p.width, cx = aO;
    const aI = aO - S, bI = bO - h, ap = p.cAp * Math.PI / 180;
    const tI = asinC(bO * Math.sin(ap) / bI); // 끝은 수평 커팅 — 안쪽 끝점은 바깥 끝점과 같은 높이
    const outer = cat(arcS(cx, cy, aO, bO, ap, 2 * Math.PI - ap, p.sqO), arcS(cx, cy, aI, bI, 2 * Math.PI - tI, tI, p.sqI));
    return { contours: [outer], L: 0, R: 2 * aO, hLines: [cy + bO * Math.sin(ap), cy - bO * Math.sin(ap)], vLines: [cx] };
  },
  e(p) {
    const { S, h, os, XH } = metrics(p);
    const bO = XH / 2 + os, cy = XH / 2, aO = bO * p.eRound * p.width, cx = aO;
    const aI = aO - S, bI = bO - h;
    const hb = h * p.eBarT, barC = XH * p.eBar, yb0 = barC - hb / 2, yb1 = barC + hb / 2;
    const tA = asinC((yb0 - cy) / bO);
    const tTo = -p.eAp * Math.PI / 180, yT = cy + bO * Math.sin(tTo);
    // 끝을 수평으로 자르면(h) 안쪽 끝점이 같은 높이에서, 획에 직각으로 자르면(r) 같은 각도에서 끝난다
    const tTi = p.eCut === 'r' ? tTo : asinC((yT - cy) / bI);
    const outer = cat(
      arcS(cx, cy, aO, bO, tA, 2 * Math.PI + tTo, p.sqO),
      arcS(cx, cy, aI, bI, 2 * Math.PI + tTi, Math.PI - asinC((yb0 - cy) / bI), p.sqI),
    );
    const t1 = asinC((yb1 - cy) / bI);
    const counter = arcS(cx, cy, aI, bI, t1, Math.PI - t1, p.sqI);
    return { contours: [outer, counter], L: 0, R: 2 * aO, hLines: [yb0, yb1, yT], vLines: [cx, aO - aI ? cx - aI : 0, cx + aI] };
  },
  y(p) {
    const { S, h, XH } = metrics(p);
    const Wy = 461 * p.width * wFol(p, 'y'), xv = Wy / 2, Dy = p.yDepth; // 꼬리 깊이 (Overused y는 154, g는 193)
    let wd = S;
    for (let i = 0; i < 3; i++) { const phi = Math.atan2(XH, xv - wd / 2); wd = S / Math.sin(phi); }
    const xRc = Wy - wd / 2;
    let dx = xv - xRc, dy = -XH; const dl = Math.hypot(dx, dy); dx /= dl; dy /= dl;
    const nx = dy, ny = -dx; // toward the inside of the turn (up-left)
    const yBot = -Dy + h / 2;
    const rMax = (0 - yBot - 8) / (1 - ny);
    const r = Math.min(p.yRad, rMax);
    const t = (yBot + r - r * ny) / dy;
    const Q = { x: xv + t * dx, y: t * dy }, C = { x: Q.x + r * nx, y: Q.y + r * ny };
    const a0 = Math.atan2(Q.y - C.y, Q.x - C.x), a1 = -Math.PI / 2;
    const ri = r - S / 2, ro = r + S / 2, xEnd = C.x - p.yFoot;
    const line = (x1, y1, x2, y2, y) => x1 + (x2 - x1) * (y - y1) / (y2 - y1);
    // crotch: RL ∩ LR
    const RL = [[Wy - wd, XH], [xv - wd / 2, 0]], LR = [[wd, XH], [xv + wd / 2, 0]];
    const X = intersect(RL, LR);
    const outer = cat(
      [on(0, XH), on(xv - wd / 2, 0)],
      arcQ(C.x, C.y, ri, ri, a0, a1),
      [on(xEnd, C.y - ri), on(xEnd, C.y - ro)],
      arcQ(C.x, C.y, ro, ro, a1, a0),
      [on(Wy, XH), on(Wy - wd, XH), on(X.x, X.y), on(wd, XH)],
    );
    return { contours: [outer], L: 0, R: Wy, hLines: [C.y, C.y - ro, C.y - ri], vLines: [xv, C.x, xEnd] };
  },
};
const area = c => c.reduce((a, q, i) => { const r = c[(i + 1) % c.length]; return a + (q.x * r.y - r.x * q.y); }, 0) / 2;
function intersect([[x1, y1], [x2, y2]], [[x3, y3], [x4, y4]]) {
  const d = (x1 - x2) * (y3 - y4) - (y1 - y2) * (x3 - x4);
  const a = x1 * y2 - y1 * x2, b = x3 * y4 - y3 * x4;
  return { x: (a * (x3 - x4) - (x1 - x2) * b) / d, y: (a * (y3 - y4) - (y1 - y2) * b) / d };
}

// ── glyph at params: Overused outline (extrapolated) or constructed ──
// a·y 폭 따라가기: e·c·g 타원이 Overused o(0.878)보다 둥글어진 만큼 a·y도 같은 배율로 — Overused의 글자 간 폭 관계 유지
// [port] wFolSet: 'lab' = the lab's behaviour (every non-g glyph follows), 'ay' = only a·y (the spec's rule)
const wFol = (p, ch) => p.wF === 'on' && ch !== 'g' && (p.wFolSet !== 'ay' || ch === 'a' || ch === 'y') ? p.eRound / 0.878 : 1;
const isBuilt = (ch, p) => (BUILD[ch] || ch === 'g') && p[ch + 'On'] === 'on';
const TAU = Math.PI * 2;
// Overused g = 속공간 + 동그라미 바깥 + 기둥·꼬리(따로 겹친 윤곽). 동그라미 두 윤곽만 원으로 바꾸고 기둥·꼬리는 그대로 둔다.
let G_FIT = 1;
function roundBowl(contours, p) {
  const box = c => { const xs = c.map(q => q.x), ys = c.map(q => q.y); return { x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys), y1: Math.max(...ys) }; };
  const boxes = contours.map(box);
  const tail = boxes.findIndex(b => b.y0 < -50);
  const rest = [0, 1, 2].filter(i => i !== tail);
  const [o, i] = (boxes[rest[0]].x1 - boxes[rest[0]].x0) > (boxes[rest[1]].x1 - boxes[rest[1]].x0) ? rest : [rest[1], rest[0]];
  const B = boxes[o], I = boxes[i], T = contours[tail];
  const side = I.x0 - B.x0, topT = B.y1 - I.y1, botT = I.y0 - B.y0;
  // 동그라미: 위쪽은 원본 높이(x높이 오버슈트)에 붙인 채 크기만 줄인다 → 작아지면서 위로 올라간다
  // 크기 정하는 규칙: free = 슬라이더 값, outer = 동그라미 왼쪽 끝을 꼬리 왼쪽 끝에, center = 동그라미 중심을 꼬리 폭의 중심에
  const tailL = Math.min(...T.map(q => q.x)), tailR = Math.max(...T.map(q => q.x));
  let aO = (B.y1 - B.y0) / 2 * p.gScale * p.eRound * p.width;
  if (p.gFit === 'outer') aO = (B.x1 - tailL) / 2;
  if (p.gFit === 'center') aO = B.x1 - (tailL + tailR) / 2;
  let bO = aO / (p.eRound * p.width), cy = B.y1 - bO;
  // e와 같은 타원: 크기·높이·획 두께 모두 e 그대로 (그로테스크의 e–g 관계)
  const M = metrics(p);
  if (p.gFit === 'e') { bO = M.XH / 2 + M.os; cy = M.XH / 2; aO = bO * p.eRound * p.width; }
  // 그로테스크 g (Overused 실측): e와 같은 비율의 타원, 높이는 e의 97.5%, 윗선은 e에 맞추고 바닥은 기준선 위로 살짝
  if (p.gFit === 'og') { bO = 0.975 * (M.XH / 2 + M.os); cy = M.XH + M.os - bO; aO = bO * p.eRound * p.width * p.gBowlW; }
  let cx = B.x1 - aO;
  // 이음: 속공간 오른쪽 = 기둥 왼쪽 (Overused g 규칙: 속 443 ≈ 기둥 442) → 동그라미 오른쪽 획이 기둥과 하나가 된다
  if (p.gJoin === 'on') { const top0 = Math.max(...T.map(q => q.y)); const capL = Math.min(...T.filter(q => q.on && q.y > top0 - 1).map(q => q.x)); cx = capL - (p.gFit === 'e' || p.gFit === 'og' ? aO - M.S : aO - side); }
  G_FIT = bO / ((B.y1 - B.y0) / 2);
  let aI = aO - side, bI = bO - (topT + botT) / 2, cyI = cy + (botT - topT) / 2;
  if (p.gFit === 'e' || p.gFit === 'og') { aI = aO - M.S; bI = bO - M.h; cyI = cy; }
  // [port] gNotch: stem-side half of the bowl outline = counter + gNotch × stem (1 = the lab's full ellipse)
  let outer = (p.gNotch ?? 1) === 1 ? arcS(cx, cy, aO, bO, 0, TAU, p.sqO).slice(0, -1) : notchedOuter(cx, cy, aO, aI + p.gNotch * M.S, bO, p.sqO, +1);
  let inner = arcS(cx, cyI, aI, bI, 0, TAU, p.sqI).slice(0, -1);
  // 꼬리 올리기: 기둥이 휘기 시작하는 점(y≈−10)부터 아래 전부를 위로 — 곧은 기둥이 짧아지고 디센더가 얕아진다
  let stem = T.map(q => q.y < 0 ? { ...q, y: q.y + p.gLift } : q);
  // 꼬리 축: 꼬리 바닥 점이 동그라미 중심과 같은 세로선 위에. 꼬리 끝은 원본처럼 동그라미 왼쪽 끝에서 같은 거리.
  // 기둥(기둥 왼쪽 선보다 오른쪽)은 건드리지 않고, 그 왼쪽만 늘이거나 줄인다.
  if (p.gTail !== 'round' && p.gAxis === 'on') {
    const top0 = Math.max(...T.map(q => q.y));
    const xL = Math.min(...T.filter(q => q.on && q.y > top0 - 1).map(q => q.x));
    const yMin = Math.min(...stem.map(q => q.y));
    const xb = stem.find(q => q.on && Math.abs(q.y - yMin) < 0.5).x;
    const tL0 = Math.min(...stem.map(q => q.x)), tL1 = (cx - aO) + (tL0 - B.x0);
    const map = x => x >= xL ? x : x >= xb ? cx + (x - xb) * (xL - cx) / (xL - xb) : tL1 + (x - tL0) * (cx - tL1) / (xb - tL0);
    stem = stem.map(q => q.y < 0 ? { ...q, x: map(q.x) } : q);
  }
  if (p.gTail === 'round') {
    // 둥근 꼬리: 원본 기둥은 그대로, 꼬리만 규칙으로 다시 그린다
    //  · 중심축 = 동그라미 중심(cx) · 깊이 = gDepth · 둥글기 = 세로반지름 ÷ 오른쪽 가로반지름(gTailR)
    //  · 왼쪽 끝은 동그라미 왼쪽 끝에 맞춤(원본 간격) · 끝은 수평 커팅, 높이는 원본 비율(깊이의 18.7%)
    //  · 곡선 긴장감·획 두께는 e·c·g와 같은 값
    const top = Math.max(...T.map(q => q.y));
    const cap = T.filter(q => q.on && q.y > top - 1);
    const xR = Math.max(...cap.map(q => q.x)), xL = Math.min(...cap.map(q => q.x)), Sg = xR - xL;
    const hT = M.h, D = p.gDepth;
    const aR = xR - cx, b = p.gTailR * aR, yC = -D + b;
    const aRi = xL - cx, bi = b - hT;
    const tL0 = Math.min(...T.map(q => q.x)), tL1 = (cx - aO) + (tL0 - B.x0);
    const aL = cx - tL1, aLi = aL - Sg;
    const yTerm = Math.min(-D * 36 / 193, yC);
    const tTo = -Math.PI / 2 - acosC((yC - yTerm) / b) + 0, tTi = -Math.PI / 2 - acosC((yC - yTerm) / bi);
    stem = cat(
      [on(xL, top)],
      arcS(cx, yC, aRi, bi, 0, -Math.PI / 2, p.sqI),
      arcS(cx, yC, aLi, bi, -Math.PI / 2, tTi, p.sqI),
      arcS(cx, yC, aL, b, tTo, -Math.PI / 2, p.sqO),
      arcS(cx, yC, aR, b, -Math.PI / 2, 0, p.sqO),
      [on(xR, top)],
    );
  }
  const sign = area(T) < 0;
  if ((area(outer) < 0) !== sign) outer = outer.reverse();
  if ((area(inner) < 0) === sign) inner = inner.reverse();
  if ((area(stem) < 0) !== sign) stem = stem.slice().reverse();
  return [inner, outer, stem];
}
function glyph(ch, p, edits = {}, raw = false) { // [port] no UI globals
  const base = ch.length > 1 && ch.endsWith('.alt') ? ch[0] : ch, g = D.glyphs[base]; // [port] .alt glyphs use the base letter's data
  if (!g) return null;
  const key = isBuilt(ch, p) && !raw ? ch + '*' : ch;
  const ed = raw ? {} : (edits[key] || {});
  let contours, L, R, hLines = [], vLines = [];
  if ((key.endsWith('*') && BUILD[ch]) || ALT_BUILD[ch]) {
    const b = (ALT_BUILD[ch] || BUILD[ch])(p);
    // TrueType 방향: 바깥 윤곽은 시계방향, 속공간은 반시계 — nonzero 채움에서 구멍이 뚫리게
    contours = b.contours.map((c, i) => (area(c) < 0) === (i === 0) ? c : c.slice().reverse()); L = b.L; R = b.R; hLines = b.hLines; vLines = b.vLines;
  } else {
    const { k } = metrics(p);
    const W = D.weights;
    const f = raw ? 1 : wFol(p, ch);
    // yW: Overused 글자의 가로획 굵기 보정 — e·c·g 가로획(h)과 같아지게
    // [port] yWSet: 'all' = yW on every Overused glyph (lab), or a string of base characters that get it (others use 1)
    const yWc = p.yWSet && p.yWSet !== 'all' && !p.yWSet.includes(base) ? 1 : p.yW;
    const wx = stemToW(raw ? p.stem : p.stem / (p.width * f)), wy = stemToW(raw ? p.stem : p.stem / k * yWc);
    const [xa, xb, tx] = bracket(W, wx), [ya, yb, ty] = bracket(W, wy);
    const mapY = y => (raw || y <= 0) ? y : y <= 500 ? y * k : y <= 700 ? 500 * k + (y - 500) * (700 - 500 * k) / 200 : y;
    const pts = g.pts[xa].map((_, i) => on(
      (g.pts[xa][i][0] + (g.pts[xb][i][0] - g.pts[xa][i][0]) * tx) * (raw ? 1 : p.width * f),
      mapY(g.pts[ya][i][1] + (g.pts[yb][i][1] - g.pts[ya][i][1]) * ty)));
    pts.forEach((q, i) => { q.on = !!g.on[i]; });
    // 정렬 유지: 원본 가장 얇은 마스터(200)에서 같은 x(또는 y)에 있던 점들은 결과에서도 같은 선 위에.
    // 굵기를 200 아래로 연장하면 마스터 사이의 작은 차이가 커져 수평·수직선이 살짝 기우는 걸 막는다.
    if (!raw) for (const ax of [0, 1]) {
      // 실제 직선(이웃한 두 on점)으로 이어진 점들만 묶는다 — 우연히 같은 좌표인 점은 건드리지 않음
      const par = g.pts[200].map((_, i) => i), find = i => par[i] === i ? i : (par[i] = find(par[i]));
      let c0 = 0;
      for (const e of g.end) { for (let i = c0; i <= e; i++) { const j = i === e ? c0 : i + 1; if (g.on[i] && g.on[j] && g.pts[200][i][ax] === g.pts[200][j][ax]) par[find(i)] = find(j); } c0 = e + 1; }
      const groups = new Map();
      g.pts[200].forEach((q, i) => { const k = find(i); if (!groups.has(k)) groups.set(k, []); groups.get(k).push(i); });
      for (const ids of groups.values()) if (ids.length > 1) {
        const key = ax ? 'y' : 'x', m = ids.reduce((a, i) => a + pts[i][key], 0) / ids.length;
        ids.forEach(i => { pts[i][key] = m; });
      }
      // 원본에서도 2 이하로 어긋난 수평·수직 직선(획이 기둥 속으로 살짝 파고드는 이음)은 기둥 선에 붙여 곧게
      const P2 = g.pts[200], cnt = v => P2.filter(q => q[ax] === v).length; // 많이 쓰인 좌표 = 기둥 선
      let s0 = 0;
      for (const e of g.end) {
        for (let i = s0; i <= e; i++) {
          const j = i === e ? s0 : i + 1;
          if (!g.on[i] || !g.on[j]) continue;
          const d = Math.abs(P2[i][ax] - P2[j][ax]), long = Math.abs(P2[i][1 - ax] - P2[j][1 - ax]);
          if (d === 0 || d > 2 || long < 30) continue;
          const [from, to] = cnt(P2[i][ax]) >= cnt(P2[j][ax]) ? [j, i] : [i, j];
          pts[from][ax ? 'y' : 'x'] = pts[to][ax ? 'y' : 'x'];
        }
        s0 = e + 1;
      }
    }
    contours = []; let s = 0;
    for (const e of g.end) { contours.push(pts.slice(s, e + 1)); s = e + 1; }
    if (key === 'g*') contours = roundBowl(contours, p);
    else if (ALT_BOWL[ch] && !raw) contours = altBowl(contours, p, ALT_BOWL[ch]); // [port]
    const xs = contours.flat().map(q => q.x); L = Math.min(...xs); R = Math.max(...xs);
    if (raw) {
      const [aa, ab, ta] = bracket(W, p.stem === undefined ? 300 : stemToW(p.stem));
      return finish(ch, key, contours, L, R, g.adv[aa] + (g.adv[ab] - g.adv[aa]) * ta, [], [], true);
    }
  }
  // apply point edits (indexes run across contours in order)
  let idx = 0;
  contours = contours.map(c => c.map(q => { const d = ed[idx]; const r = { ...q, idx: idx++ }; if (d) { r.x += d[0]; r.y += d[1]; } return r; }));
  // spacing: sidebearings of the Overused 200 master, scaled — lighter weights need air
  // [port] sbMaster: which Overused master the sidebearings come from (lab: 200)
  const SB = p.sbMaster || 200;
  const ref = g.pts[SB].map(q => q[0]);
  const lsb = Math.min(...ref) * p.width * p.spacing, rsb = (g.adv[SB] - Math.max(...ref)) * p.width * p.spacing;
  const shift = lsb - L;
  contours.forEach(c => c.forEach(q => { q.x += shift; }));
  return { ch, key, contours, adv: lsb + (R - L) + rsb, hLines, vLines: vLines.map(v => v + shift), built: key.endsWith('*') };
}
function finish(ch, key, contours, L, R, adv) {
  let idx = 0;
  contours = contours.map(c => c.map(q => ({ ...q, idx: idx++ })));
  return { ch, key, contours, adv, hLines: [], vLines: [], built: false };
}


// ── [port] extensions ──
// Parameters added by the port. Defaults keep the lab's output unchanged.
export const EXT_DEF = { wFolSet: 'lab', sbMaster: 200, gNotch: 1, yWSet: 'all' };

// Bowl outline with the stem-side half narrower: side +1 = stem on the right (d q g), −1 = stem on the left (b p).
function notchedOuter(cx, cy, aFar, aNear, b, k, side) {
  const aR = side > 0 ? aNear : aFar, aL = side > 0 ? aFar : aNear;
  return cat(arcS(cx, cy, aR, b, -Math.PI / 2, Math.PI / 2, k), arcS(cx, cy, aL, b, Math.PI / 2, 3 * Math.PI / 2, k)).slice(0, -1);
}

// o.alt: e's ellipse, closed (same size, tension, stroke and contrast as e·c).
const ALT_BUILD = {
  'o.alt'(p) {
    const { S, h, os, XH } = metrics(p);
    const bO = XH / 2 + os, cy = XH / 2, aO = bO * p.eRound * p.width, cx = aO;
    const aI = aO - S, bI = bO - h;
    const outer = arcS(cx, cy, aO, bO, 0, TAU, p.sqO).slice(0, -1);
    const counter = arcS(cx, cy, aI, bI, 0, TAU, p.sqI).slice(0, -1);
    return { contours: [outer, counter], L: 0, R: 2 * aO, hLines: [], vLines: [cx] };
  },
};
// b d p q .alt: Overused stem (same glyph() path) + the shared e ellipse as the bowl,
// joined like g (gJoin): the counter's stem-side edge sits on the stem's inner edge.
const ALT_BOWL = { 'b.alt': -1, 'd.alt': +1, 'p.alt': -1, 'q.alt': +1 };
function altBowl(contours, p, side) {
  const box = c => { const xs = c.map(q => q.x), ys = c.map(q => q.y); return { x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys), y1: Math.max(...ys) }; };
  const boxes = contours.map(box);
  const si = boxes.findIndex(b => b.y1 - b.y0 > 600);
  const T = contours[si], sb = boxes[si];
  const M = metrics(p);
  const bO = M.XH / 2 + M.os, cy = M.XH / 2, aO = bO * p.eRound * p.width;
  const aI = aO - M.S, bI = bO - M.h;
  const cx = side > 0 ? sb.x0 - aI : sb.x1 + aI;
  const n = p.gNotch ?? 1;
  let outer = n === 1 ? arcS(cx, cy, aO, bO, 0, TAU, p.sqO).slice(0, -1) : notchedOuter(cx, cy, aO, aI + n * M.S, bO, p.sqO, side);
  let inner = arcS(cx, cy, aI, bI, 0, TAU, p.sqI).slice(0, -1);
  const sign = area(T) < 0;
  if ((area(outer) < 0) !== sign) outer = outer.reverse();
  if ((area(inner) < 0) === sign) inner = inner.reverse();
  return [T, outer, inner];
}

export { metrics, arcQ, arcS, cat, BUILD, roundBowl, glyph, stemToW, wToStem, area, ALT_BUILD, ALT_BOWL };
