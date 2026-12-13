'use client';

import { useQuery } from '@tanstack/react-query';
import { Bell } from 'lucide-react';

import { PageLink as NextLink } from '@/components/ui/page-link';

import { notificationUiCopy } from './copy';
import styles from './notifications.module.css';

import type { Locale } from '@/i18n/config';

export function NotificationBell({ locale }: { locale: Locale }) {
  const copy = notificationUiCopy(locale);
  const unread = useQuery({
    queryKey: ['notification-unread'],
    retry: false,
    refetchInterval: 60_000,
    queryFn: async () => {
      const response = await fetch('/api/notifications/unread', {
        credentials: 'same-origin',
        cache: 'no-store',
        signal: AbortSignal.timeout(10_000),
      });
      if (!response.ok) return null;
      const { z } = await import('zod');
      return z.object({ unread: z.number() }).parse(await response.json()).unread;
    },
  });
  if (unread.data == null) return <span className={styles.bell} aria-hidden="true" />;
  const label = copy.bell.replace('{count}', String(unread.data));
  return (
    <NextLink className={styles.bell} href={`/${locale}/account/notifications`} aria-label={label}>
      <Bell size={20} aria-hidden="true" />
      {unread.data > 0 && (
        <span className={styles.badge}>{unread.data > 99 ? '99+' : unread.data}</span>
      )}
    </NextLink>
  );
}
