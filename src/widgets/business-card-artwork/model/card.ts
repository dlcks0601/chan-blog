/** 명함 치수(mm) — 표준 90 × 50, 두께 0.8 */
export const CARD_W = 90;
export const CARD_H = 50;
export const CARD_T = 0.8;

/** 종이 — 흰 코튼지, 인쇄는 검정 */
export const PAPER_COLOR = '#f2f2ee';
export const INK_COLOR = '#161616';

/** 글자 엠보싱 — 앞면은 'legacy'가 솟고, 뒷면은 같은 자리가 꺼진다(뒤에서 보면 좌우가 뒤집힌다) */
export const WORDMARK = 'legacy';
/** 엠보싱 글자 크기(mm, 글꼴 크기). x높이 띠를 명함 가운데에 둔다 */
export const WORDMARK_SIZE = 11;

/** 블라인드 엠보싱 — 이만큼 솟고 꺼진다(mm) */
export const EMBOSS_DEPTH = 0.15;
/** 글자 가장자리가 종이에서 올라오는 어깨 폭(mm) */
export const EMBOSS_SOFT = 0.2;
/** 종이 결의 높이(mm) */
export const PAPER_GRAIN = 0.012;

/** 텍스처 해상도 — mm 당 픽셀 */
export const PX_PER_MM = 24;

/** 글꼴 — legacy Sans Thin 하나. 한글 이름만 Pretendard Thin 부분집합(legacy Card KR) */
export const FONT_URL = '/fonts/legacySans-Thin.woff2';
export const FONT_KR_URL = '/fonts/legacyCardKR-Thin.woff2';

/** 뒷면 인쇄 — 글자 2.2 mm, 줄 간격 3.1 mm, 여백 5 mm */
export const TEXT = { size: 2, line: 2.8, margin: 5 };
/** 라벨: 글자는 2 mm 칸 가운데, 점은 그 뒤 0.9 mm, 값은 4.4 mm에서 시작 */
export const LABEL = { slot: 2, dot: 0.9, value: 4.4 };

/** 이름(오른쪽 위) — 가장 긴 줄이 오른쪽 여백에서 끝난다 */
export const NAME_LINES = ['Lee Chan 이찬', 'Product Design Engineer'];
/** 연락처(왼쪽 아래) */
export const CONTACTS: readonly (readonly [string, string])[] = [
  ['E', 'comfyofmymind@gmail.com'],
  ['W', 'leechan.vercel.app'],
  ['G', 'github.com/dlcks0601'],
  ['I', '@leechvnn'],
];
