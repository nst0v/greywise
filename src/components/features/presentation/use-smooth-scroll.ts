import { useEffect } from 'react';

import { scrollStep, wheelTarget, type ScrollMotion } from '@/modules/presentation/scroll';

const desktopMotion =
  '(prefers-reduced-motion: no-preference) and (hover: hover) and (pointer: fine)';

function isPageScroll(event: WheelEvent) {
  // Keep browser shortcuts and device-specific line/page units native.
  if (
    event.defaultPrevented ||
    !event.cancelable ||
    event.ctrlKey ||
    event.metaKey ||
    event.altKey ||
    event.shiftKey ||
    event.deltaMode !== WheelEvent.DOM_DELTA_PIXEL ||
    !event.deltaY
  )
    return false;

  if (
    document.body.hasAttribute('data-scroll-locked') ||
    getComputedStyle(document.body).overflowY === 'hidden'
  )
    return false;
  for (const node of event.composedPath()) {
    if (node === document.body) break;
    if (!(node instanceof HTMLElement)) continue;
    if (
      node.matches('input, textarea, select, dialog, [role="dialog"], [data-chat]') ||
      node.isContentEditable
    )
      return false;
    if (
      node.scrollHeight > node.clientHeight &&
      /auto|scroll/.test(getComputedStyle(node).overflowY)
    )
      return false;
  }
  return true;
}

export function useSmoothScroll(pathname: string) {
  useEffect(() => {
    const media = window.matchMedia(desktopMotion);
    let frame: number | undefined;
    let motion: ScrollMotion = { position: 0, velocity: 0 };
    let nativeUntil = 0;
    let target = 0;
    let last = 0;

    function stop() {
      if (frame !== undefined) cancelAnimationFrame(frame);
      frame = undefined;
      nativeUntil = 0;
    }

    function advance(now: number) {
      // Yield to focus changes, route restoration or any other external scroll.
      if (Math.abs(window.scrollY - motion.position) > 1) return stop();
      motion = scrollStep(motion, target, now - last);
      last = now;
      window.scrollTo({ top: motion.position, behavior: 'instant' });
      frame = motion.position === target ? undefined : requestAnimationFrame(advance);
    }

    function wheel(event: WheelEvent) {
      // A precision gesture can cross the wheel threshold in both directions.
      // Keep its entire burst native, and let smaller wheel ticks finish a running glide.
      const now = performance.now();
      if (
        event.deltaX !== 0 ||
        (frame === undefined && (now < nativeUntil || Math.abs(event.deltaY) < 24))
      ) {
        stop();
        nativeUntil = now + 180;
        return;
      }
      if (!isPageScroll(event)) return stop();
      const current = window.scrollY;
      const limit = document.documentElement.scrollHeight - window.innerHeight;
      if (frame === undefined || Math.abs(current - motion.position) > 1) {
        motion = { position: current, velocity: 0 };
        target = current;
        last = now;
      }
      target = wheelTarget(current, target, event.deltaY, limit);
      if (target === current) return stop();
      event.preventDefault();
      frame ??= requestAnimationFrame(advance);
    }

    const controller = new AbortController();
    const { signal } = controller;
    function sync() {
      stop();
      if (media.matches) window.addEventListener('wheel', wheel, { passive: false, signal });
      else window.removeEventListener('wheel', wheel);
    }
    sync();
    media.addEventListener('change', sync, { signal });
    for (const event of ['pointerdown', 'keydown', 'popstate', 'hashchange', 'pagehide']) {
      window.addEventListener(event, stop, { signal, capture: true });
    }
    return () => {
      controller.abort();
      stop();
    };
  }, [pathname]);
}
