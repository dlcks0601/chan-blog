import { cn } from '@/shared/lib/utils';
import { METRICS, WORD } from '../model/outlines';

// 선은 확대돼도 1px 로 남게 한다(다른 작품의 설계 그림과 같은 규칙).
const HAIRLINE = {
  stroke: 'currentColor',
  vectorEffect: 'non-scaling-stroke',
  fill: 'none',
} as const;

const PAD = 120;
const TOP = METRICS.ascender + 140;
const BOTTOM = METRICS.descender - 140;

interface ConstructionProps {
  className?: string;
}

/**
 * 설계 그림 — 'legacy' 를 Light 의 외곽선과 점(곡선의 끝점)으로만 그리고,
 * 기준선 · x높이 · 대문자 높이 · 어센더 · 디센더와 글자 가장자리에 선을 긋는다.
 */
export function Construction({ className }: ConstructionProps) {
  const width = WORD.width;
  const guides = [
    METRICS.ascender,
    METRICS.cap,
    METRICS.xHeight,
    METRICS.baseline,
    METRICS.descender,
  ];
  const edges = [
    ...new Set(WORD.glyphs.flatMap(g => [g.bounds[0], g.bounds[2]])),
  ];

  return (
    <div className={cn('flex items-center', className)}>
      <svg
        viewBox={`${-PAD} ${-TOP} ${width + PAD * 2} ${TOP - BOTTOM}`}
        role='img'
        aria-label='legacy 글자의 외곽선과 점, 기준선을 그린 설계 그림'
        className={cn('block w-full')}
      >
        <g transform='scale(1 -1)'>
          {guides.map(y => (
            <line
              key={y}
              x1={-PAD}
              x2={width + PAD}
              y1={y}
              y2={y}
              {...HAIRLINE}
              strokeOpacity={0.22}
            />
          ))}
          {edges.map(x => (
            <line
              key={x}
              x1={x}
              x2={x}
              y1={BOTTOM}
              y2={TOP}
              {...HAIRLINE}
              strokeOpacity={0.22}
            />
          ))}
          {WORD.glyphs.map((g, i) => (
            <g key={i}>
              <path d={g.d} {...HAIRLINE} />
              {g.points.map(([x, y], j) => (
                <circle key={j} cx={x} cy={y} r={7} fill='currentColor' />
              ))}
            </g>
          ))}
        </g>
      </svg>
    </div>
  );
}
