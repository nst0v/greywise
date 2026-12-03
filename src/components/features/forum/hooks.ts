'use client';

import { useEffect, useRef, useState } from 'react';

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
    try {
      const stored = sessionStorage.getItem(key);
      if (stored) requestAnimationFrame(() => window.scrollTo(0, Number(stored)));
    } catch {
      /* Browser storage is optional. */
    }
  }, [key, ready]);
  useEffect(() => {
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
