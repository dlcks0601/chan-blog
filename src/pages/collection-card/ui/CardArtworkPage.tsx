import Image from 'next/image';

import { getArtwork } from '@/entities/artwork';
import { cn } from '@/shared/lib/utils';
import {
  BusinessCard,
  EmbossDiagram,
  LayoutDiagram,
  TypeDiagram,
} from '@/widgets/business-card-artwork';
import { SiteFrame } from '@/widgets/site-frame';

/** 설계 과정 — 로고 작품과 같은 세 칸 */
const PROCESS = [
  { title: '01 Type', spec: 'legacy Sans Thin', Diagram: TypeDiagram },
  { title: '02 Layout', spec: '5 mm margins', Diagram: LayoutDiagram },
  { title: '03 Emboss', spec: '± 0.15 mm', Diagram: EmbossDiagram },
];

const SPECS = [
  { title: 'Size', spec: '90 × 50 × 0.8 mm' },
  { title: 'Type', spec: 'legacy Sans Thin' },
  { title: 'Emboss', spec: 'front +0.15 mm, back −0.15 mm' },
];

export function CardArtworkPage() {
  const artwork = getArtwork('card');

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
            <span>{artwork.title}</span>
            <span className={cn('text-muted')}>
              {artwork.medium} — {artwork.year}
            </span>
          </figcaption>
        </figure>

        <figure className={cn('pt-section')}>
          <div
            className={cn(
              'flex aspect-square items-center justify-center bg-surface',
              'md:aspect-auto md:h-[min(640px,70vh)]'
            )}
          >
            <Image
              src='/artworks/card/tray.png'
              alt='명함 한 묶음이 은색 트레이에 담긴 사진'
              width={977}
              height={684}
              sizes='(min-width: 768px) 60vw, 90vw'
              className={cn('h-auto w-[85%] md:h-[80%] md:w-auto')}
            />
          </div>
          <figcaption className={cn('flex justify-between gap-x-10 pt-2')}>
            <span>Photo</span>
            <span className={cn('text-muted')}>Stack on a silver tray</span>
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

        <ol
          className={cn(
            'grid gap-x-gutter gap-y-section pt-section md:grid-cols-3'
          )}
        >
          {PROCESS.map(({ title, spec, Diagram }) => (
            <li key={title}>
              <div
                className={cn(
                  'h-85 bg-surface',
                  'flex items-center justify-center'
                )}
              >
                <Diagram className={cn('w-[82%]')} />
              </div>
              <div className={cn('flex justify-between pt-2')}>
                <span>{title}</span>
                <span className={cn('text-muted')}>{spec}</span>
              </div>
            </li>
          ))}
        </ol>
      </article>
    </SiteFrame>
  );
}
