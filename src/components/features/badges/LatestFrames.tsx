'use client';

import { Pause, Play } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useEffect, useRef, useState } from 'react';

import styles from './latest-frames.module.css';

import type { ReactNode } from 'react';

export function LatestFrames({ children, repeat }: { children: ReactNode; repeat: ReactNode }) {
  const t = useTranslations('badges');
  const rail = useRef<HTMLDivElement>(null);
  const [paused, setPaused] = useState(false);
  const stopped = useRef(false);
  const [reduced, setReduced] = useState(false);

  useEffect(() => {
    const media = window.matchMedia('(prefers-reduced-motion: reduce)');
    const update = () => setReduced(media.matches);
    update();
    media.addEventListener('change', update);
    return () => media.removeEventListener('change', update);
  }, []);

  useEffect(() => {
    const el = rail.current;
    if (!el || reduced || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const group = el.querySelector<HTMLElement>('[data-original]');
    if (!group) return;
    let width = 0;
    let visible = false;
    let pointer = false;
    let frame = 0;
    let last = 0;
    let rest = 0;
    let resume = 0;
    const measure = () => {
      const next = group.getBoundingClientRect().width;
      if (next <= 0) return;
      el.scrollLeft = width ? (el.scrollLeft * next) / width : next;
      width = next;
    };
    const resize = new ResizeObserver(measure);
    resize.observe(group);
    measure();
    function stop() {
      cancelAnimationFrame(frame);
      frame = 0;
      last = 0;
    }
    const tick = (time: number) => {
      const elapsed = last ? Math.min(time - last, 48) : 0;
      last = time;
      if (!pointer && time >= resume && !el.matches(':focus-within') && !stopped.current && width) {
        // Accumulate fractional pixels so movement is independent of display refresh rate.
        rest += elapsed * 0.035;
        if (rest >= 1) {
          const step = Math.floor(rest);
          rest -= step;
          const next = el.scrollLeft + step;
          el.scrollLeft = next >= width * 2 ? next - width : next;
        }
      }
      frame = requestAnimationFrame(tick);
    };
    const observer = new IntersectionObserver(([entry]) => {
      visible = Boolean(entry?.isIntersecting);
      stop();
      if (visible) frame = requestAnimationFrame(tick);
    });
    observer.observe(el);
    const hold = () => {
      pointer = true;
    };
    const release = () => {
      pointer = false;
      resume = performance.now() + 800;
    };
    const touch = (event: PointerEvent) => {
      if (event.pointerType === 'touch') hold();
    };
    const endTouch = (event: PointerEvent) => {
      if (event.pointerType === 'touch') release();
    };
    const enter = (event: PointerEvent) => {
      if (event.pointerType === 'mouse') hold();
    };
    const leave = (event: PointerEvent) => {
      if (event.pointerType === 'mouse') release();
    };
    const manual = () => {
      if (!width || el.matches(':focus-within')) return;
      if (el.scrollLeft < width * 0.5) el.scrollLeft += width;
      else if (el.scrollLeft > width * 2.25) el.scrollLeft -= width;
    };
    el.addEventListener('scroll', manual, { passive: true });
    el.addEventListener('pointerenter', enter);
    el.addEventListener('pointerleave', leave);
    el.addEventListener('pointerdown', touch);
    el.addEventListener('pointercancel', endTouch);
    el.addEventListener('pointerup', endTouch);
    return () => {
      stop();
      resize.disconnect();
      observer.disconnect();
      el.removeEventListener('scroll', manual);
      el.removeEventListener('pointerenter', enter);
      el.removeEventListener('pointerleave', leave);
      el.removeEventListener('pointerdown', touch);
      el.removeEventListener('pointercancel', endTouch);
      el.removeEventListener('pointerup', endTouch);
    };
  }, [reduced]);
  const label = paused ? t('playFrames') : t('pauseFrames');
  return (
    <section className={styles.section}>
      <div className={styles.heading}>
        <h2>{t('latestVideos')}</h2>
        <button
          type="button"
          onClick={() => {
            stopped.current = !paused;
            setPaused(!paused);
          }}
          aria-label={label}
          title={label}
        >
          {paused ? <Play size={19} aria-hidden /> : <Pause size={19} aria-hidden />}
        </button>
      </div>
      <div ref={rail} role="group" aria-label={t('latestVideos')} className={styles.rail}>
        {!reduced && (
          <div className={styles.strip} aria-hidden>
            {repeat}
          </div>
        )}
        <div className={styles.strip} data-original="">
          {children}
        </div>
        {!reduced && (
          <div className={styles.strip} aria-hidden>
            {repeat}
          </div>
        )}
      </div>
    </section>
  );
}
