import Image from 'next/image';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { ARTWORKS, type ArtworkSlug } from '@/entities/artwork';
import { cn } from '@/shared/lib/utils';
import { WeightWave } from '@/shared/ui';
import { DuoFold } from '@/widgets/duo-artwork';
import { SiteFrame } from '@/widgets/site-frame';

/** 목록에서 사각형 안에 보여줄 작품 그 자체. */
const PREVIEWS: Record<ArtworkSlug, ReactNode> = {
  // 심볼만 — 칸이 정수 픽셀이 되게 높이는 11의 배수 (8 · 12px 칸)
  duo: <DuoFold autoplay />,
  card: (
    <Image
      src='/artworks/card/tray.png'
      alt=''
      width={977}
      height={684}
      sizes='(min-width: 768px) 25vw, 50vw'
      className={cn('h-auto w-4/5')}
    />
  ),
  type: <WeightWave text='legacy' fill={70} />,
};

export function CollectionPage() {
  return (
    <SiteFrame>
      <ul
        className={cn(
          'grid grid-cols-2 gap-x-gutter gap-y-section md:grid-cols-4'
        )}
      >
        {ARTWORKS.map(artwork => (
          <li key={artwork.slug}>
            <Link
              href={`/collection/${artwork.slug}`}
              className={cn('group block')}
            >
              <div
                className={cn(
                  'relative aspect-3/4 bg-surface',
                  'flex items-center justify-center'
                )}
              >
                {PREVIEWS[artwork.slug]}
              </div>
              <p
                className={cn(
                  'pt-2',
                  'transition-colors group-hover:text-muted'
                )}
              >
                {artwork.title}
              </p>
            </Link>
          </li>
        ))}
      </ul>
    </SiteFrame>
  );
}
