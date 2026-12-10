'use client';

import { useEffect, useRef } from 'react';
import { cn } from '@/shared/lib/utils';

// 처음 자세 — 살짝 돌려 위로 기울인다(라디안)
const START_YAW = -0.22;
const START_PITCH = 0.14;
// 처음 빛 — 왼쪽 위에서 비스듬히
const START_LIGHT: [number, number] = [-0.7, 0.55];
// 빛이 내려올 수 있는 가장 낮은 높이
const LIGHT_LOW = 0.2;

const clamp = (value: number, min: number, max: number) =>
  Math.min(max, Math.max(min, value));

interface BusinessCardProps {
  className?: string;
}

/**
 * legacy 블랙 명함 — 앞면은 마크가 솟고, 뒷면은 같은 자리가 꺼진 블라인드 엠보싱.
 * 끌면 돌아가고 놓으면 관성으로 멈춘다. 포인터가 있는 쪽에서 빛이 낮게 스친다.
 * 더블클릭하면 처음 자세로, 뒤집기 버튼이나 F 키로 앞뒤를 바꾼다.
 * three.js 는 카드가 나타날 때 따로 불러오고, 움직일 게 없거나 화면 밖이면 그리지 않는다.
 * 동작 줄이기 설정이면 관성과 전환 없이 바로 그 자세로 간다.
 */
export function BusinessCard({ className }: BusinessCardProps) {
  const rootRef = useRef<HTMLDivElement>(null);
  const flipRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const root = rootRef.current!;
    const flipButton = flipRef.current!;
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
    let cancelled = false;
    let teardown = () => {};

    import('../lib/cardScene').then(async ({ createCardScene }) => {
      if (cancelled) return;
      const card = await createCardScene();
      if (cancelled) {
        card.dispose();
        return;
      }
      const canvas = card.canvas;
      canvas.className = cn(
        'block size-full opacity-0 transition-opacity duration-500'
      );
      root.prepend(canvas);

      const s = {
        yaw: START_YAW,
        pitch: START_PITCH,
        vy: 0,
        vp: 0,
        flip: 0,
        flipGoal: 0,
        light: [...START_LIGHT],
        lightGoal: [...START_LIGHT],
        resetting: false,
      };
      let drag: { x: number; y: number } | null = null;
      let visible = false;
      let frame = 0;

      const settled = () =>
        !drag &&
        !s.resetting &&
        Math.abs(s.vy) + Math.abs(s.vp) < 1e-4 &&
        Math.abs(s.flipGoal - s.flip) < 1e-3 &&
        Math.abs(s.lightGoal[0] - s.light[0]) +
          Math.abs(s.lightGoal[1] - s.light[1]) <
          1e-3;

      const step = () => {
        frame = 0;
        if (!drag) {
          s.yaw += s.vy;
          s.pitch += s.vp;
          s.vy *= 0.92;
          s.vp *= 0.92;
        }
        if (s.resetting) {
          s.yaw += (START_YAW - s.yaw) * 0.1;
          s.pitch += (START_PITCH - s.pitch) * 0.1;
          if (
            Math.abs(START_YAW - s.yaw) + Math.abs(START_PITCH - s.pitch) <
            1e-3
          )
            s.resetting = false;
        }
        s.pitch = clamp(s.pitch, -1.3, 1.3);
        const ease = reduced ? 1 : 0.08;
        s.flip += (s.flipGoal - s.flip) * ease;
        s.light[0] += (s.lightGoal[0] - s.light[0]) * (reduced ? 1 : 0.06);
        s.light[1] += (s.lightGoal[1] - s.light[1]) * (reduced ? 1 : 0.06);

        card.setPose(s.yaw, s.pitch, s.flip);
        card.setLight(s.light[0], s.light[1]);
        card.render();
        if (visible && !settled()) frame = requestAnimationFrame(step);
      };
      const wake = () => {
        if (visible && !frame) frame = requestAnimationFrame(step);
      };

      const resize = () => {
        card.resize(root.clientWidth, root.clientHeight);
        step();
      };
      const resizeObserver = new ResizeObserver(resize);
      resizeObserver.observe(root);

      const visibility = new IntersectionObserver(([entry]) => {
        visible = entry.isIntersecting;
        wake();
      });
      visibility.observe(root);

      const onPointerDown = (event: PointerEvent) => {
        if (event.target === flipButton) return;
        root.setPointerCapture(event.pointerId);
        drag = { x: event.clientX, y: event.clientY };
        s.resetting = false;
        wake();
      };
      const onPointerMove = (event: PointerEvent) => {
        const rect = root.getBoundingClientRect();
        // 빛은 늘 카드 위쪽에서 온다 — 아래 끝(뒤집기 버튼 쪽)으로 가도 면이 꺼지지 않게
        s.lightGoal = [
          clamp(((event.clientX - rect.left) / rect.width) * 2 - 1, -1, 1),
          clamp(1 - (event.clientY - rect.top) / rect.height, LIGHT_LOW, 1),
        ];
        if (drag) {
          const dx = event.clientX - drag.x;
          const dy = event.clientY - drag.y;
          drag = { x: event.clientX, y: event.clientY };
          s.vy = reduced ? 0 : dx * 0.006;
          s.vp = reduced ? 0 : dy * 0.006;
          s.yaw += dx * 0.006;
          s.pitch += dy * 0.006;
        }
        wake();
      };
      const onPointerUp = () => {
        drag = null;
        wake();
      };
      const reset = () => {
        s.vy = s.vp = 0;
        s.flipGoal = 0;
        if (reduced) {
          s.yaw = START_YAW;
          s.pitch = START_PITCH;
        } else s.resetting = true;
        wake();
      };
      const flip = () => {
        s.flipGoal = s.flipGoal ? 0 : 1;
        flipButton.setAttribute('aria-pressed', String(!!s.flipGoal));
        wake();
      };
      const onKeyDown = (event: KeyboardEvent) => {
        const turn = {
          ArrowLeft: [-0.15, 0],
          ArrowRight: [0.15, 0],
          ArrowUp: [0, -0.15],
          ArrowDown: [0, 0.15],
        }[event.key];
        if (turn) {
          event.preventDefault();
          s.resetting = false;
          s.yaw += turn[0];
          s.pitch += turn[1];
          wake();
        } else if (event.key === 'f' || event.key === 'F') flip();
        else if (event.key === 'Escape') reset();
      };

      root.addEventListener('pointerdown', onPointerDown);
      root.addEventListener('pointermove', onPointerMove);
      root.addEventListener('pointerup', onPointerUp);
      root.addEventListener('pointercancel', onPointerUp);
      root.addEventListener('dblclick', reset);
      root.addEventListener('keydown', onKeyDown);
      flipButton.addEventListener('click', flip);

      canvas.classList.remove('opacity-0');

      teardown = () => {
        cancelAnimationFrame(frame);
        resizeObserver.disconnect();
        visibility.disconnect();
        root.removeEventListener('pointerdown', onPointerDown);
        root.removeEventListener('pointermove', onPointerMove);
        root.removeEventListener('pointerup', onPointerUp);
        root.removeEventListener('pointercancel', onPointerUp);
        root.removeEventListener('dblclick', reset);
        root.removeEventListener('keydown', onKeyDown);
        flipButton.removeEventListener('click', flip);
        card.dispose();
        canvas.remove();
      };
    });

    return () => {
      cancelled = true;
      teardown();
    };
  }, []);

  return (
    <div
      ref={rootRef}
      tabIndex={0}
      role='group'
      aria-label='legacy 블랙 명함 — 앞면은 마크가 솟고 뒷면은 같은 자리가 꺼진 블라인드 엠보싱. 끌거나 방향키로 돌리고 F 로 뒤집는다'
      className={cn(
        'absolute inset-0 cursor-grab touch-none select-none active:cursor-grabbing',
        className
      )}
    >
      <button
        ref={flipRef}
        type='button'
        aria-pressed='false'
        className={cn(
          'absolute right-gutter bottom-gutter cursor-pointer',
          'transition-colors hover:text-muted'
        )}
      >
        Flip
      </button>
    </div>
  );
}
