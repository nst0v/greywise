'use client';

import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useLocale } from 'next-intl';
import { useLayoutEffect, useState, type ReactNode } from 'react';

import { restoreTheme } from '@/modules/presentation/theme';

export function Providers({ children }: { children: ReactNode }) {
  const locale = useLocale();
  // App Router may replace <html> on locale navigation without re-running the head script.
  useLayoutEffect(restoreTheme, [locale]);

  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: { staleTime: 60_000, retry: 1, refetchOnWindowFocus: false },
          mutations: { retry: false },
        },
      }),
  );

  return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>;
}
