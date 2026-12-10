'use client';

import { useLayoutEffect, useRef, useState } from 'react';
import { cn } from '@/shared/lib/utils';
import {
  CARD_H,
  CARD_T,
  CARD_W,
  CONTACTS,
  EMBOSS_DEPTH,
  EMBOSS_SOFT,
  LABEL,
  NAME_LINES,
  TEXT,
  WORDMARK,
  WORDMARK_SIZE,
} from '../model/card';

// 선은 확대돼도 1px 로 남게 한다(로고 작품의 설계 그림과 같은 규칙).
const HAIRLINE = {
  stroke: 'currentColor',
  vectorEffect: 'non-scaling-stroke',
  fill: 'none',
} as const;
const TYPE = "'legacy Sans', 'legacy Card KR'";

interface DiagramProps {
  className?: string;
}

function Label({
  x,
  y,
  size,
  anchor = 'start',
  children,
}: {
  x: number;
  y: number;
  size: number;
  anchor?: 'start' | 'middle' | 'end';
  children: string;
}) {
  return (
    <text
      x={x}
      y={y}
      fontSize={size}
      textAnchor={anchor}
      fill='currentColor'
      className={cn('text-muted')}
    >
      {children}
    </text>
  );
}

/** 01 — legacy Sans Thin. 명함 글씨 한 줄을 크게 놓고 기준선 · x높이 · 대문자 높이를 긋는다(1000 단위). */
export function TypeDiagram({ className }: DiagramProps) {
  const lines = [
    { y: 0, label: 'baseline' },
    { y: -500, label: 'x 500' },
    { y: -650, label: 'cap 650' },
  ];
  return (
    <svg viewBox='-40 -900 4720 1250' aria-hidden className={className}>
      {lines.map(({ y, label }) => (
        <g key={label}>
          <line
            x1={-40}
            x2={4180}
            y1={y}
            y2={y}
            {...HAIRLINE}
            strokeOpacity={0.28}
          />
          <Label x={4220} y={y + 30} size={90}>
            {label}
          </Label>
        </g>
      ))}
      <text
        x={0}
        y={0}
        fontSize={1000}
        fill='currentColor'
        style={{ fontFamily: TYPE, fontWeight: 200 }}
      >
        Lee Chan
      </text>
      <Label x={0} y={300} size={90}>
        stem 40 · one weight, no bold
      </Label>
    </svg>
  );
}

/** 02 — 뒷면 배치(mm). 여백 5 mm, 이름은 오른쪽 위에서 가장 긴 줄이 여백에 닿고, 연락처는 왼쪽 아래 라벨 옆. */
export function LayoutDiagram({ className }: DiagramProps) {
  const nameRef = useRef<SVGGElement>(null);
  const [nameX, setNameX] = useState<number | null>(null);
  const { size, line, margin } = TEXT;
  const baseline = (top: number) => top + (line - 1.35 * size) / 2 + size;
  const contactsTop = CARD_H - margin - CONTACTS.length * line;

  // 가장 긴 줄의 폭을 재서 오른쪽 여백에 맞춘다 — 명함 텍스처와 같은 규칙
  useLayoutEffect(() => {
    const measure = () => {
      const texts = nameRef.current?.querySelectorAll('text');
      if (!texts?.length) return;
      const widest = Math.max(
        ...[...texts].map(t => t.getComputedTextLength())
      );
      setNameX(CARD_W - margin - widest);
    };
    measure();
    document.fonts?.ready.then(measure);
  }, [margin]);

  const text = {
    fontSize: size,
    fill: 'currentColor',
    style: { fontFamily: TYPE, fontWeight: 200 },
  };
  return (
    <svg viewBox='-9 -7 108 64' aria-hidden className={className}>
      <rect
        x={0}
        y={0}
        width={CARD_W}
        height={CARD_H}
        {...HAIRLINE}
        strokeOpacity={0.5}
      />
      <rect
        x={margin}
        y={margin}
        width={CARD_W - 2 * margin}
        height={CARD_H - 2 * margin}
        {...HAIRLINE}
        strokeOpacity={0.22}
        strokeDasharray='2 3'
      />
      {/* 가운데 음각 — 뒤에서 보면 좌우가 뒤집힌 글자 */}
      <text
        x={0}
        y={0}
        fontSize={WORDMARK_SIZE}
        textAnchor='middle'
        transform={`translate(${CARD_W / 2} ${CARD_H / 2 + WORDMARK_SIZE * 0.25}) scale(-1 1)`}
        fill='currentColor'
        fillOpacity={0.14}
        style={{ fontFamily: TYPE, fontWeight: 200 }}
      >
        {WORDMARK}
      </text>
      <g ref={nameRef} opacity={nameX === null ? 0 : 1}>
        {NAME_LINES.map((l, i) => (
          <text
            key={l}
            x={nameX ?? 0}
            y={baseline(margin + i * line)}
            {...text}
          >
            {l}
          </text>
        ))}
      </g>
      {CONTACTS.map(([label, value], i) => {
        const y = baseline(contactsTop + i * line);
        return (
          <g key={label}>
            <text
              x={margin + LABEL.slot / 2}
              y={y}
              textAnchor='middle'
              {...text}
            >
              {label}
            </text>
            <text x={margin + LABEL.slot + LABEL.dot} y={y} {...text}>
              .
            </text>
            <text x={margin + LABEL.value} y={y} {...text}>
              {value}
            </text>
          </g>
        );
      })}
      <Label x={margin / 2} y={-2} size={2.2} anchor='middle'>
        5
      </Label>
      <Label x={CARD_W / 2} y={-2} size={2.2} anchor='middle'>
        {`${CARD_W} × ${CARD_H}`}
      </Label>
      <Label x={-1.5} y={baseline(contactsTop) + 0.4} size={2.2} anchor='end'>
        {`${line}`}
      </Label>
    </svg>
  );
}

/** 03 — 단면(실제 비율, 1 mm = 40). 앞면이 솟은 만큼 뒷면이 꺼진다. 글자 획 하나를 잘라 본 모양. */
export function EmbossDiagram({ className }: DiagramProps) {
  const k = 40;
  const T = CARD_T * k;
  const d = EMBOSS_DEPTH * k;
  const s = EMBOSS_SOFT * k;
  const stroke = 0.44 * k; // Thin 획 폭 ≈ 0.04 em × 11 mm
  const x0 = 40;
  const x1 = x0 + s;
  const x2 = x1 + stroke;
  const x3 = x2 + s;
  const W = x3 + 40;
  // 어깨는 부드러운 S 곡선
  const bump = (y: number, dy: number) =>
    `M0 ${y} L${x0} ${y} C${x0 + s / 2} ${y} ${x1 - s / 2} ${y + dy} ${x1} ${y + dy} L${x2} ${y + dy} C${x2 + s / 2} ${y + dy} ${x3 - s / 2} ${y} ${x3} ${y} L${W} ${y}`;
  return (
    <svg
      viewBox={`-6 ${-d - 22} ${W + 64} ${T + d + 44}`}
      aria-hidden
      className={className}
    >
      <path d={bump(0, -d)} {...HAIRLINE} />
      <path d={bump(T, -d)} {...HAIRLINE} />
      <line
        x1={0}
        x2={0}
        y1={0}
        y2={T}
        {...HAIRLINE}
        strokeOpacity={0.28}
        strokeDasharray='2 3'
      />
      <line
        x1={W}
        x2={W}
        y1={0}
        y2={T}
        {...HAIRLINE}
        strokeOpacity={0.28}
        strokeDasharray='2 3'
      />
      <Label x={W + 6} y={-d + 1.5} size={5}>
        {`front +${EMBOSS_DEPTH}`}
      </Label>
      <Label x={W + 6} y={T + 1.5} size={5}>
        {`back −${EMBOSS_DEPTH}`}
      </Label>
      <Label x={W + 6} y={T / 2 + 1.5} size={5}>
        {`paper ${CARD_T}`}
      </Label>
      <Label x={(x0 + x3) / 2} y={-d - 6} size={5} anchor='middle'>
        {`shoulder ${EMBOSS_SOFT}`}
      </Label>
    </svg>
  );
}
