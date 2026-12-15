import { useEffect } from 'react';

import { scrollStep, wheelTarget } from '@/modules/presentation/scroll';

const desktopMotion =
  '(prefers-reduced-motion: no-preference) and (hover: hover) and (pointer: fine)';

function isPageScroll(event: WheelEvent) {
  // Keep precision gestures, browser shortcuts and device-specific line/page units native.
  if (
    event.defaultPrevented ||
    !event.cancelable ||
    event.ctrlKey ||
    event.metaKey ||
    event.altKey ||
    event.shiftKey ||
    event.deltaMode !== WheelEvent.DOM_DELTA_PIXEL ||
    event.deltaX !== 0 ||
    Math.abs(event.deltaY) < 50 ||
    !Number.isInteger(event.deltaY)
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
    let position = 0;
    let target = 0;
    let last = 0;

    function stop() {
      if (frame !== undefined) cancelAnimationFrame(frame);
      frame = undefined;
    }

    function advance(now: number) {
      // Yield to focus changes, route restoration or any other external scroll.
      if (Math.abs(window.scrollY - position) > 1) return stop();
      position = scrollStep(position, target, now - last);
      last = now;
      window.scrollTo({ top: position, behavior: 'instant' });
      frame = position === target ? undefined : requestAnimationFrame(advance);
    }

    function wheel(event: WheelEvent) {
      if (!isPageScroll(event)) return stop();
      const current = window.scrollY;
      const limit = document.documentElement.scrollHeight - window.innerHeight;
      if (frame === undefined) {
        position = target = current;
        last = performance.now();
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
