'use client';

import { usePathname } from 'next/navigation';
import { useLayoutEffect } from 'react';

export function useChatViewport() {
  const pathname = usePathname();
  useLayoutEffect(() => {
    // The chat survives navigation, but the site template owns a new sticky header.
    const header = document.querySelector('.site-header');
    const visual = window.visualViewport;
    // Radix mounts the expanded dialog outside the dock.
    const style = document.documentElement.style;
    function measure() {
      const top = Math.max(header?.getBoundingClientRect().bottom ?? 0, visual?.offsetTop ?? 0);
      const keyboard = visual
        ? Math.max(0, window.innerHeight - visual.height - visual.offsetTop)
        : 0;
      style.setProperty('--chat-visible-top', `${top}px`);
      style.setProperty('--chat-keyboard-height', `${keyboard}px`);
    }
    measure();
    const observer = new ResizeObserver(measure);
    if (header) observer.observe(header, { box: 'border-box' });
    // A notice above the header scrolls away before the header sticks.
    window.addEventListener('scroll', measure, { passive: true });
    window.addEventListener('resize', measure);
    visual?.addEventListener('resize', measure);
    visual?.addEventListener('scroll', measure);
    return () => {
      observer.disconnect();
      window.removeEventListener('scroll', measure);
      window.removeEventListener('resize', measure);
      visual?.removeEventListener('resize', measure);
      visual?.removeEventListener('scroll', measure);
      style.removeProperty('--chat-visible-top');
      style.removeProperty('--chat-keyboard-height');
    };
  }, [pathname]);
}
