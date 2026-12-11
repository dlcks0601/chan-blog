import Image from 'next/image';
import { cn } from '@/shared/lib/utils';
import { TextLink } from '@/shared/ui';
import { SiteFrame } from '@/widgets/site-frame';

const PHOTO = {
  width: 1084,
  height: 1422,
  sizes: '(min-width: 1024px) 360px, 70vw',
} as const;

export function HomePage() {
  return (
    <SiteFrame>
      <div className={cn('flex h-full flex-col')}>
        <p className={cn('max-w-140')}>
          <span className={cn('block')}>
            Hello, I&apos;m a Frontend Developer.
          </span>
          <span className={cn('block')}>Build anything. For users.</span>
          <span className={cn('block')}>
            Interested in the creative, interactive web and design systems.
          </span>
          <span className={cn('block')}>
            Currently at <TextLink href='https://lukuku.co'>Lukuku</TextLink>,
            crafting Shopify commerce and tools for developers and designers.
          </span>
        </p>
        {/* 소개 아래 남는 공간 가운데. 밝은 테마는 흰 반팔티 흑백 사진, 어두운 테마는 같은 구도의 검정 반팔티 —
            둘을 겹쳐 두고 테마 전환 크로스페이드로 바뀐다. */}
        <div className={cn('flex grow items-center justify-center pt-section')}>
          <div className={cn('relative w-[70%] max-w-90')}>
            <Image
              {...PHOTO}
              src='/assets/home/tee-white-bw.png'
              alt='흰 반팔티 목 안쪽에 달린 legacy 라벨'
              priority
              className={cn('h-auto w-full dark:invisible')}
            />
            <Image
              {...PHOTO}
              src='/assets/home/tee-black-bw.png'
              alt='검정 반팔티 목 안쪽에 달린 legacy 라벨'
              priority
              className={cn(
                'invisible absolute inset-0 h-auto w-full dark:visible'
              )}
            />
          </div>
        </div>
      </div>
    </SiteFrame>
  );
}
