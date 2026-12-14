'use client';

import { useParams } from 'next/navigation';

import styles from '@/components/features/auth/account.module.css';
import { notificationUiCopy } from '@/components/features/notifications/copy';
import { PillButton } from '@/components/ui/primitives';
import { isLocale } from '@/i18n/config';

export default function NotificationError({ reset }: { reset: () => void }) {
  const { locale } = useParams<{ locale: string }>();
  const copy = notificationUiCopy(isLocale(locale) ? locale : 'ru');
  return (
    <div className={styles.column}>
      <p role="alert">{copy.error}</p>
      <PillButton onClick={reset}>{copy.retry}</PillButton>
    </div>
  );
}
