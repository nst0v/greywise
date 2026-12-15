'use client';

import { useEffect, useLayoutEffect, useRef, useState } from 'react';

export function useDebounced(value: string, delay = 300) {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const timer = window.setTimeout(() => setDebounced(value), delay);
    return () => window.clearTimeout(timer);
  }, [value, delay]);
  return debounced;
}

export function useNextPage(hasNext: boolean, loading: boolean, next: () => unknown) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const element = ref.current;
    if (!element || !hasNext) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry?.isIntersecting && !loading) void next();
      },
      { rootMargin: '240px' },
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, [hasNext, loading, next]);
  return ref;
}

export function useScrollRestoration(key: string, ready: boolean) {
  const restored = useRef(false);
  useEffect(() => {
    restored.current = false;
  }, [key]);
  useEffect(() => {
    if (!ready || restored.current) return;
    restored.current = true;
    if (window.location.hash) return;
    try {
      const stored = sessionStorage.getItem(key);
      if (stored) {
        const frame = requestAnimationFrame(() =>
          window.scrollTo({ top: Number(stored), left: 0, behavior: 'instant' }),
        );
        return () => cancelAnimationFrame(frame);
      }
    } catch {
      /* Browser storage is optional. */
    }
  }, [key, ready]);
  // Capture the list position before the router scrolls to the incoming thread.
  useLayoutEffect(() => {
    const save = () => {
      try {
        sessionStorage.setItem(key, String(window.scrollY));
      } catch {
        /* Browser storage is optional. */
      }
    };
    window.addEventListener('pagehide', save);
    return () => {
      save();
      window.removeEventListener('pagehide', save);
    };
  }, [key]);
}
