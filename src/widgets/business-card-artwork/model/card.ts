import {
  type GridPoint,
  LEGACY_GLYPH_CELLS,
  LEGACY_LETTERS,
  LEGACY_MARK_POSITIONS,
} from '@/shared/config';

/** 명함 치수(mm) — 표준 90 × 50, 두께 0.8 */
export const CARD_W = 90;
export const CARD_H = 50;
export const CARD_T = 0.8;

/** 마크 한 칸 = 1 mm → 10 × 11 mm, 정중앙 */
export const MARK_COLS = 10;
export const MARK_ROWS = 11;
export const CELL_MM = 1;

/** 블라인드 엠보싱 — 앞면은 이만큼 솟고, 뒷면은 같은 자리가 이만큼 꺼진다(mm) */
export const EMBOSS_DEPTH = 0.15;
/** 마크 가장자리가 종이에서 올라오는 어깨 폭(mm) */
export const EMBOSS_SOFT = 0.2;
/** 종이 결의 높이(mm) */
export const PAPER_GRAIN = 0.012;

/** 높이맵 해상도 — mm 당 픽셀 */
export const PX_PER_MM = 24;

/** 심볼(10 × 11)에서 채워진 칸 — 글자를 겹쳐 놓은 합집합 */
export const MARK_CELLS: readonly GridPoint[] = (() => {
  const seen = new Set<string>();
  const cells: GridPoint[] = [];
  for (const letter of LEGACY_LETTERS) {
    const [ox, oy] = LEGACY_MARK_POSITIONS[letter];
    for (const [x, y] of LEGACY_GLYPH_CELLS[letter]) {
      const key = `${ox + x},${oy + y}`;
      if (seen.has(key)) continue;
      seen.add(key);
      cells.push([ox + x, oy + y]);
    }
  }
  return cells;
})();
