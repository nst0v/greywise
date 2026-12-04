import { headers } from 'next/headers';
import { notFound, redirect } from 'next/navigation';
import { setRequestLocale } from 'next-intl/server';

import { hasRole } from '@/access';
import { NotificationCenter } from '@/components/features/notifications/center';
import { isEnabled } from '@/config/features';
import { isLocale } from '@/i18n/config';
import { AuthError, requireUser } from '@/modules/auth/guards';
import { getNotificationInbox } from '@/modules/notifications/inbox';
import { getNotificationPreferences } from '@/modules/notifications/preferences';

export const metadata = { robots: { index: false, follow: false } };
export default async function NotificationsPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!isLocale(locale) || !isEnabled('account')) notFound();
  setRequestLocale(locale);
  const { payload, user } = await requireUser(new Headers(await headers())).catch(
    (error: unknown) => {
      if (error instanceof AuthError && error.status === 401) redirect(`/${locale}/auth/login`);
      throw error;
    },
  );
  const [initial, preferences] = await Promise.all([
    getNotificationInbox(payload, user),
    getNotificationPreferences(payload, user),
  ]);
  const artist = hasRole(user, ['admin', 'artist']);
  return (
    <NotificationCenter
      locale={locale}
      initial={initial}
      preferences={preferences}
      artist={artist}
    />
  );
}
