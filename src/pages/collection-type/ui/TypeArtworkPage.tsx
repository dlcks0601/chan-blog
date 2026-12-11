import { cn } from '@/shared/lib/utils';
import { WeightWave } from '@/shared/ui';
import {
  Construction,
  InstallWindow,
  Specimen,
} from '@/widgets/legacy-sans-artwork';
import { SiteFrame } from '@/widgets/site-frame';

/** 덩어리 사이 간격 — section 세 배. 서로 다른 장면이 한눈에 갈리도록 넓게 띄운다. */
const GAP = 'pt-[calc(var(--section)*3)]';

/** 큰 그림 한 장 — 이 작품은 그림 뒤에 따로 바탕을 깔지 않고 페이지 바탕 그대로 쓴다(한 색으로 통일). */
function Plate({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <figure className={className}>
      <div
        className={cn(
          'flex items-center justify-center',
          'aspect-square md:aspect-auto md:h-[min(640px,70vh)]'
        )}
      >
        {children}
      </div>
    </figure>
  );
}

export function TypeArtworkPage() {
  return (
    <SiteFrame>
      <article>
        <Plate>
          <WeightWave text='legacy Sans 레거시 산스' fill={86} />
        </Plate>

        <section
          className={cn('grid gap-x-gutter gap-y-4 md:grid-cols-12', GAP)}
        >
          <h2 className={cn('font-semibold md:col-span-6')}>Typeface</h2>
          <p className={cn('md:col-span-6')} lang='ko'>
            레거시 산스는 legacy 의 국·영문 전용 서체입니다. legacy 는 좋아하는
            것들을 모아 기록하고 남기는 곳이고, 서체는 그 기록을 담는 첫 번째
            그릇입니다. 오래 좋아해 온 서체들처럼 획은 가늘지만 형태는 단단하게,
            둥근 곡선은 하나의 타원에서 고르게 이어지도록 다듬어 작은 글자에서도
            조형의 아름다움이 남도록 했습니다. 한글과 영문은 같은 굵기와 높이로
            맞춰 섞어 써도 하나의 목소리로 읽힙니다. Thin, Light, SemiBold 세
            가지 굵기로 지나간 작업과 지금의 작업, 그리고 앞으로의 작업을 같은
            결로 남깁니다.
          </p>
        </section>

        <Specimen className={cn(GAP)} />

        <Plate className={cn(GAP)}>
          <Construction className={cn('h-full w-full')} />
        </Plate>

        <figure className={cn(GAP)}>
          <div className={cn('flex justify-center pb-section')}>
            <InstallWindow className={cn('w-[min(466px,88%)]')} />
          </div>
        </figure>
      </article>
    </SiteFrame>
  );
}
