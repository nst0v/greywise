'use client';

import { usePathname, useSearchParams } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useEffect, useLayoutEffect, useOptimistic, useState } from 'react';

import { navigationEvent, navigationShape } from '@/modules/presentation/navigation';

import { PageSkeleton } from './page-skeleton';

type Pending = ReturnType<typeof navigationShape>;

function headerOffset() {
  return { top: document.querySelector('.site-header')?.getBoundingClientRect().bottom ?? 0 };
}

export function NavigationFeedback() {
  const pathname = usePathname();
  const search = useSearchParams();
  const t = useTranslations('loading');
  // Next starts a React transition. Its optimistic state is discarded on
  // commit, interruption or rollback, including a redirect.
  const [pending, setPending] = useOptimistic<Pending>(null);
  const [offset, setOffset] = useState<ReturnType<typeof headerOffset>>();
  const waiting = pending !== null;

  useLayoutEffect(() => {
    function begin(event: Event) {
      if (!(event instanceof CustomEvent) || typeof event.detail !== 'string') return;
      const current = new URL(pathname, location.origin);
      current.search = search.toString();
      const target = new URL(event.detail, location.href);
      setPending(navigationShape(current, target));
    }
    window.addEventListener(navigationEvent, begin);
    return () => window.removeEventListener(navigationEvent, begin);
  }, [pathname, search, setPending]);

  useEffect(() => {
    if (!waiting) {
      setOffset(undefined);
      return;
    }
    // Delay only the placeholder. A fast navigation never mounts the skeleton.
    const timer = window.setTimeout(() => setOffset(headerOffset()), 160);
    return () => window.clearTimeout(timer);
  }, [waiting]);

  const visible = waiting && offset !== undefined;
  useEffect(() => {
    if (!visible) return;
    // A streamed RSC response can finish while React is still suspended. If
    // the transition survives the next paint, resync the sticky header and
    // give React a render pass. Never navigate again or dismiss a pending page.
    let frame = 0;
    function sync() {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => setOffset(headerOffset()));
    }
    const observer =
      typeof PerformanceObserver === 'undefined'
        ? null
        : new PerformanceObserver((list) => {
            if (list.getEntries().some((entry) => entry.name.includes('_rsc='))) {
              cancelAnimationFrame(frame);
              frame = requestAnimationFrame(sync);
            }
          });
    observer?.observe({ entryTypes: ['resource'] });
    window.addEventListener('resize', sync);
    return () => {
      observer?.disconnect();
      cancelAnimationFrame(frame);
      window.removeEventListener('resize', sync);
    };
  }, [visible]);

  return (
    <>
      <span className="sr-only" role="status">
        {visible ? t('label') : null}
      </span>
      {visible && (
        <div className={pending === 'update' ? 'route-update' : 'route-pending'} style={offset}>
          {pending !== 'update' && <PageSkeleton variant={pending} />}
        </div>
      )}
    </>
  );
}
