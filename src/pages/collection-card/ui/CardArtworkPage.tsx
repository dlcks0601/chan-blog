import { cn } from '@/shared/lib/utils';
import { BusinessCard } from '@/widgets/business-card-artwork';
import { SiteFrame } from '@/widgets/site-frame';

/** 명함 — 아직 Collection 목록에는 걸지 않는다. 주소로만 들어온다. */
const SPECS = [
  { title: 'Size', spec: '90 × 50 × 0.8 mm' },
  { title: 'Mark', spec: '10 × 11 mm, 1 mm cells' },
  { title: 'Emboss', spec: 'front +0.15 mm, back −0.15 mm' },
];

export function CardArtworkPage() {
  return (
    <SiteFrame>
      <article>
        <figure>
          <div
            className={cn(
              'relative aspect-square bg-surface md:aspect-auto md:h-[min(640px,70vh)]'
            )}
          >
            <BusinessCard />
            <p
              className={cn(
                'absolute bottom-gutter left-gutter',
                'pointer-events-none text-muted'
              )}
            >
              Drag
            </p>
          </div>
          <figcaption className={cn('flex justify-between gap-x-10 pt-2')}>
            <span>card</span>
            <span className={cn('text-muted')}>
              Black cotton paper, blind emboss — 2026
            </span>
          </figcaption>
        </figure>

        <dl
          className={cn('grid gap-x-gutter gap-y-2 pt-section md:grid-cols-3')}
        >
          {SPECS.map(({ title, spec }) => (
            <div key={title} className={cn('flex justify-between')}>
              <dt>{title}</dt>
              <dd className={cn('text-muted')}>{spec}</dd>
            </div>
          ))}
        </dl>
      </article>
    </SiteFrame>
  );
}
