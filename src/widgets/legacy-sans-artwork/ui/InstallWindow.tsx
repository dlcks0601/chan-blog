'use client';

import { useState, type CSSProperties } from 'react';
import { cn } from '@/shared/lib/utils';
import { FIT } from '../model/outlines';
import styles from './InstallWindow.module.css';

const STYLES = [
  { name: 'Thin', weight: 100, kr: '씬' },
  { name: 'Light', weight: 300, kr: '라이트' },
  { name: 'SemiBold', weight: 600, kr: '세미볼드' },
] as const;

/** 설치 파일에 넣은 예문(name ID 19)과 같은 여덟 줄 */
const sample = (name: string, kr: string) => [
  `legacy Sans ${name}`,
  'ABCDEFGHIJKLMNO',
  'PQRSTUVWXYZ',
  'abcdefghijklmnopqrstu',
  'vwxyz 0123456789',
  `레거시 산스 ${kr}`,
  '가나다라마바사아',
  '자차카타파하',
];

function Chevrons() {
  return (
    <svg viewBox='0 0 12 22' aria-hidden>
      <path
        d='M1.5 8 6 3.5 10.5 8M1.5 14 6 18.5 10.5 14'
        fill='none'
        stroke='currentColor'
        strokeWidth={2.2}
        strokeLinecap='round'
        strokeLinejoin='round'
      />
    </svg>
  );
}

interface InstallWindowProps {
  className?: string;
}

/**
 * macOS 서체 설치 창(다크 모드)을 그대로 그린 것. 둘째 칸에서 굵기를 고르면 예문이 바뀐다.
 * 한국어 맥의 실제 설치 창은 글꼴의 예문을 쓰지 않고 기본 예문만 보여 줘서, 이렇게 그림으로 다시 그렸다.
 */
export function InstallWindow({ className }: InstallWindowProps) {
  const [index, setIndex] = useState(0);
  const current = STYLES[index];
  const preview = {
    '--fit': FIT[current.name],
    fontWeight: current.weight,
  } as CSSProperties;

  return (
    <div className={cn(styles.frame, className)}>
      <div className={styles.win}>
        <div className={styles.bar}>
          <div className={styles.dots} aria-hidden>
            <i />
            <i />
            <i />
          </div>
          <div className={styles.title}>3개의 글자체</div>
        </div>
        <div className={styles.pops}>
          <div className={styles.pop}>
            legacysans
            <Chevrons />
          </div>
          <label className={styles.pop}>
            <span>{current.name}</span>
            <Chevrons />
            <select
              aria-label='굵기'
              value={index}
              onChange={event => setIndex(Number(event.target.value))}
            >
              {STYLES.map(({ name }, i) => (
                <option key={name} value={i}>
                  {name}
                </option>
              ))}
            </select>
          </label>
        </div>
        <div className={styles.preview} style={preview} lang='ko'>
          {sample(current.name, current.kr).map(line => (
            <div key={line}>{line}</div>
          ))}
        </div>
        <div className={styles.foot} aria-hidden>
          <span className={styles.skip}>건너뛰기</span>
          <span className={styles.install}>설치</span>
        </div>
      </div>
    </div>
  );
}
