import 'server-only';

import { headers } from 'next/headers';
import { getTranslations } from 'next-intl/server';
import { Suspense, type ReactNode } from 'react';

import { pageShape } from '@/modules/presentation/navigation';

import { PageSkeleton } from './page-skeleton';

export async function DocumentBoundary({
  children,
  persistent = false,
}: {
  children: ReactNode;
  persistent?: boolean;
}) {
  const request = await headers();
  // The client keeps the current page until the new one can commit. Mounting a
  // second fallback here would discard it and flash even on fast transitions.
  // A persistent layout must keep its Suspense boundary across router.refresh()
  // or React remounts its children, discarding unsaved edits.
  if (
    !persistent &&
    request.get('sec-fetch-dest') !== 'document' &&
    !request.get('accept')?.includes('text/html')
  )
    return children;
  const variant = pageShape(request.get('x-site-pathname') ?? '/');
  const t = await getTranslations();
  const label = variant === 'poll' ? t('polls.load') : t('loading.label');
  return (
    <Suspense
      fallback={
        <main id="main-content" aria-busy="true" className="route-loading">
          <span className="sr-only" role="status">
            {label}
          </span>
          <PageSkeleton variant={variant} />
        </main>
      }
    >
      {children}
    </Suspense>
  );
}
