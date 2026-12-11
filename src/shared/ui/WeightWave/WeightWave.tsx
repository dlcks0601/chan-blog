import type { CSSProperties } from 'react';
import { cn } from '@/shared/lib/utils';
import { SLOTS } from '@/shared/config/waveSlots';
import styles from './WeightWave.module.css';

type WaveText = keyof typeof SLOTS;

/** 띠가 첫 글자에서 마지막 글자까지 가는 시간(초) · 시작 전 멈춤(초) */
const PASS = 2.2;
const LEAD = 0.3;

interface WeightWaveProps {
  /** 글자 칸 폭을 미리 잰 문장만 — shared/config/waveSlots.ts 의 SLOTS */
  text: WaveText;
  /** 한 줄이 상자 폭의 몇 %를 채울지 */
  fill: number;
  className?: string;
}

/** legacysans 굵기 물결 — 글자마다 같은 애니메이션을 조금씩 늦게 돌린다. */
export function WeightWave({ text, fill, className }: WeightWaveProps) {
  const slots = SLOTS[text];
  const em = slots.reduce((sum, w) => sum + w, 0);
  const step = PASS / (slots.length - 1);
  const size = { fontSize: `${fill / em}cqw` } as CSSProperties;
  return (
    <div className={cn(styles.box, className)} data-wave>
      <p className={styles.line} style={size} aria-label={text}>
        {[...text].map((ch, i) => (
          <span
            key={i}
            aria-hidden
            className={styles.char}
            style={{
              width: `${slots[i]}em`,
              animationDelay: `${(LEAD + i * step).toFixed(3)}s`,
            }}
          >
            {ch}
          </span>
        ))}
      </p>
    </div>
  );
}
