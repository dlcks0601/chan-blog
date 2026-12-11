import Link from 'next/link';
import { SLOTS } from '@/shared/config/waveSlots';
import styles from './Wordmark.module.css';

const WORD = 'legacy';
/** 시작 전 멈춤 · 글자 사이(초) — Wordmark.module.css 의 9초 한 바퀴와 함께 */
const LEAD = 0.5;
const STEP = 0.45;

/**
 * legacy 로고 — 명함과 같은 굵기로 보이는 legacysans Light 글자 "legacy"(픽셀 심볼은 쓰지 않는다).
 * 천천히 가는 굵기가 한 번 지나가고 쉰다.
 */
export function Logo() {
  return (
    <Link href='/' aria-label='legacy' className={styles.word}>
      <h1 className='sr-only'>legacy</h1>
      {[...WORD].map((ch, i) => (
        <span
          key={i}
          aria-hidden
          className={styles.char}
          style={{
            width: `${SLOTS.legacy[i]}em`,
            animationDelay: `${(LEAD + i * STEP).toFixed(2)}s`,
          }}
        >
          {ch}
        </span>
      ))}
    </Link>
  );
}
