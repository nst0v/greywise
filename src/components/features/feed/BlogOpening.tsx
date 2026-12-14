'use client';

import { useEffect, useRef } from 'react';

import styles from './feed.module.css';

import type { ReactNode } from 'react';

// Keep the chat launcher accessible while the reader is browsing the opening stories.
export function BlogOpening({ children }: { children: ReactNode }) {
  const opening = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const node = opening.current;
    if (!node || !('IntersectionObserver' in window)) return;
    const observer = new IntersectionObserver(
      (entries) => {
        node.toggleAttribute('data-reading-blog', Boolean(entries.at(-1)?.isIntersecting));
      },
      { rootMargin: '-96px 0px 0px' },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, []);
  return (
    <div ref={opening} className={styles.page} data-reading-blog="">
      {children}
    </div>
  );
}
