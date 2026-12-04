'use client';

import { useEffect } from 'react';

export function PwaRuntime() {
  useEffect(() => {
    if ('serviceWorker' in navigator) {
      void navigator.serviceWorker
        .register('/sw.js', { updateViaCache: 'none' })
        .catch(() => undefined);
    }
    const scheme = window.matchMedia('(prefers-color-scheme: dark)');
    const updateColor = () => {
      const color = getComputedStyle(document.documentElement)
        .getPropertyValue('--color-background')
        .trim();
      if (color)
        document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]').forEach((tag) => {
          tag.content = color;
          tag.removeAttribute('media');
        });
    };
    const observer = new MutationObserver(updateColor);
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['class', 'data-theme', 'style'],
    });
    scheme.addEventListener('change', updateColor);
    updateColor();
    return () => {
      observer.disconnect();
      scheme.removeEventListener('change', updateColor);
    };
  }, []);
  return null;
}
