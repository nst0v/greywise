import { getLocale } from 'next-intl/server';

import { notificationUiCopy } from '@/components/features/notifications/copy';
import styles from '@/components/features/notifications/notifications.module.css';
import { isLocale } from '@/i18n/config';

export default async function NotificationLoading() {
  const locale = await getLocale();
  const copy = notificationUiCopy(isLocale(locale) ? locale : 'ru');
  return (
    <main className={styles.page} id="main-content" aria-busy="true">
      <p role="status">{copy.pending}</p>
    </main>
  );
}
