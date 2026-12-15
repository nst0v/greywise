'use client';

import { useLayoutEffect } from 'react';

export function useChatViewport(pathname: string, home: boolean) {
  useLayoutEffect(() => {
    // The chat survives navigation, but the site template owns a new sticky header.
    const header = document.querySelector('.site-header');
    const actions = home ? header?.querySelector('.header-actions') : null;
    const brand = home ? header?.querySelector('.site-brand') : null;
    const phone = window.matchMedia('(max-width: 47.99rem)');
    const visual = window.visualViewport;
    // Radix mounts the expanded dialog outside the dock.
    const style = document.documentElement.style;
    function measure() {
      const top = Math.max(header?.getBoundingClientRect().bottom ?? 0, visual?.offsetTop ?? 0);
      const keyboard = visual
        ? Math.max(0, window.innerHeight - visual.height - visual.offsetTop)
        : 0;
      // Use spare space in the sticky header. A player or long wordmark may need it back.
      if (actions && brand && phone.matches) {
        const bar = actions.getBoundingClientRect();
        const room = bar.left - brand.getBoundingClientRect().right;
        const fits = room >= bar.height && bar.height > 0;
        if (fits) {
          style.setProperty('--home-chat-right', `${window.innerWidth - bar.left}px`);
          style.setProperty('--home-chat-top', `${bar.top + bar.height / 2}px`);
        }
        document.documentElement.toggleAttribute('data-home-chat', fits);
      } else {
        document.documentElement.removeAttribute('data-home-chat');
      }
      style.setProperty('--chat-visible-top', `${top}px`);
      style.setProperty('--chat-keyboard-height', `${keyboard}px`);
    }
    measure();
    const observer = new ResizeObserver(measure);
    if (header) observer.observe(header, { box: 'border-box' });
    if (actions) observer.observe(actions, { box: 'border-box' });
    if (brand) observer.observe(brand, { box: 'border-box' });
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
      document.documentElement.removeAttribute('data-home-chat');
      style.removeProperty('--home-chat-right');
      style.removeProperty('--home-chat-top');
      style.removeProperty('--chat-visible-top');
      style.removeProperty('--chat-keyboard-height');
    };
  }, [home, pathname]);
}
