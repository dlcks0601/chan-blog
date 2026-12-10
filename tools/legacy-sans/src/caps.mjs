// legacy Sans — 대문자 C를 소문자 c와 같은 규칙으로 다시 그린다.
// 타원(바깥·안) 크기는 Overused C에서 잰 그대로, 끝은 수평 커팅, 두 끝 사이 틈은 c와 같게.
// (실험: .superpowers/type-audit/caps.mjs)
import { arcS, cat, area } from './engine.mjs';

const TAU = Math.PI * 2;
const asinC = v => Math.asin(Math.max(-1, Math.min(1, v)));
const bounds = cs => { const xs = cs.flat().map(q => q.x); return [Math.min(...xs), Math.max(...xs)]; };
const near = (a, b) => Math.abs(a.x - b.x) < 1e-6 && Math.abs(a.y - b.y) < 1e-6;

// c의 틈: 두 끝 사이 세로 거리 = 2 · bO · sin(cAp)
export function cGap(p) {
  const bO = p.xh / 2 + 10 * p.xh / 500;
  return 2 * bO * Math.sin(p.cAp * Math.PI / 180);
}

// Overused C 윤곽 점 번호: 바깥 왼 0 · 아래 4 · 위 28 / 안 왼 16 · 아래 12 · 위 20.
// 왼쪽 끝과 오른쪽 여백은 그대로 두고, 폭이 바뀐 만큼 advance를 고친다.
export function closeC(g0, p, gap) {
  const g = { ...g0, contours: g0.contours.map(c => c.map(q => ({ ...q }))) };
  const c = g.contours[0], before = bounds(g.contours);
  if (g.contours.length !== 1 || c.length !== 32) throw new Error('C: unexpected outline');
  const cx = (c[4].x + c[28].x) / 2, cy = (c[4].y + c[28].y) / 2, bO = (c[28].y - c[4].y) / 2;
  const cxI = (c[12].x + c[20].x) / 2, cyI = (c[12].y + c[20].y) / 2, bI = (c[20].y - c[12].y) / 2;
  const aO = cx - c[0].x, aI = aO - (c[16].x - c[0].x);
  const t = asinC(gap / 2 / bO);
  const yUp = cy + bO * Math.sin(t), yLo = cy - bO * Math.sin(t);
  let out = cat(
    arcS(cx, cy, aO, bO, t, TAU - t, p.sqO),
    arcS(cxI, cyI, aI, bI, TAU + asinC((yLo - cyI) / bI), asinC((yUp - cyI) / bI), p.sqI),
  );
  if (near(out[0], out[out.length - 1])) out = out.slice(0, -1);
  if ((area(out) < 0) !== (area(c) < 0)) out = out.reverse();
  g.contours = [out];
  g.adv += bounds(g.contours)[1] - before[1];
  return g;
}
