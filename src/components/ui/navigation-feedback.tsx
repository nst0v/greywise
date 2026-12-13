'use client';

import { usePathname, useSearchParams } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useEffect, useOptimistic, useState } from 'react';

import { navigationEvent, navigationShape } from '@/modules/presentation/navigation';

import { PageSkeleton } from './page-skeleton';

type Pending = ReturnType<typeof navigationShape>;

export function NavigationFeedback() {
  const pathname = usePathname();
  const search = useSearchParams();
  const t = useTranslations('loading');
  // Next starts a React transition. Its optimistic state is discarded on
  // commit, interruption or rollback, including a redirect.
  const [pending, setPending] = useOptimistic<Pending>(null);
  const [top, setTop] = useState<number>();
  const waiting = pending !== null;

  useEffect(() => {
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
      setTop(undefined);
      return;
    }
    // Delay only the placeholder. A fast navigation never mounts the skeleton.
    const timer = window.setTimeout(() => {
      setTop(document.querySelector('.site-header')?.getBoundingClientRect().bottom ?? 0);
    }, 160);
    return () => window.clearTimeout(timer);
  }, [waiting]);

  const visible = waiting && top !== undefined;
  return (
    <>
      <span className="sr-only" role="status">
        {visible ? t('label') : null}
      </span>
      {visible && (
        <div className={pending === 'update' ? 'route-update' : 'route-pending'} style={{ top }}>
          {pending !== 'update' && <PageSkeleton variant={pending} />}
        </div>
      )}
    </>
  );
}
