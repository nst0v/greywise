'use client';

import { useParams } from 'next/navigation';

import { notificationUiCopy } from '@/components/features/notifications/copy';
import styles from '@/components/features/notifications/notifications.module.css';
import { PillButton } from '@/components/ui/primitives';
import { isLocale } from '@/i18n/config';

export default function NotificationError({ reset }: { reset: () => void }) {
  const { locale } = useParams<{ locale: string }>();
  const copy = notificationUiCopy(isLocale(locale) ? locale : 'ru');
  return (
    <main className={styles.page} id="main-content">
      <p role="alert">{copy.error}</p>
      <PillButton onClick={reset}>{copy.retry}</PillButton>
    </main>
  );
}
