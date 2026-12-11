import { cn } from '@/shared/lib/utils';

const WEIGHTS = [
  { name: 'Thin', kr: '씬', className: 'font-thin' },
  { name: 'Light', kr: '라이트', className: 'font-light' },
  { name: 'SemiBold', kr: '세미볼드', className: 'font-semibold' },
];

const LATIN = [
  'AaBbCcDdEeFfGg',
  'HhIiJjKkLlMmNnOo',
  'PpQqRrSsTtUuVv',
  'WwXxYyZz&?!@.,;:>}]',
];
const HANGUL = ['가나다라마바사아자차카', '타파하1234567890'];

interface SpecimenProps {
  className?: string;
}

/** 굵기별 견본 — 본문과 같은 한 크기(14px)로, 굵기만 다르게 세 칸. */
export function Specimen({ className }: SpecimenProps) {
  return (
    <div
      className={cn(
        'grid gap-x-gutter gap-y-section md:grid-cols-3',
        className
      )}
    >
      {WEIGHTS.map(({ name, kr, className: weight }) => (
        <div key={name} className={cn(weight)}>
          <p>legacy Sans</p>
          <p>{name}</p>
          {LATIN.map(line => (
            <p key={line}>{line}</p>
          ))}
          <p className={cn('pt-5')} lang='ko'>
            레거시 산스
          </p>
          <p lang='ko'>{kr}</p>
          {HANGUL.map(line => (
            <p key={line} lang='ko'>
              {line}
            </p>
          ))}
        </div>
      ))}
    </div>
  );
}
