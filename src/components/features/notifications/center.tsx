'use client';

import { useInfiniteQuery, useMutation, useQueryClient } from '@tanstack/react-query';

import { PageLink as NextLink } from '@/components/ui/page-link';
import { PillButton } from '@/components/ui/primitives';

import { NotificationComposer } from './composer';
import { notificationUiCopy } from './copy';
import styles from './notifications.module.css';
import { NotificationPreferences } from './preferences';

import type { Locale } from '@/i18n/config';
import type { getNotificationInbox } from '@/modules/notifications/inbox';
import type { getNotificationPreferences } from '@/modules/notifications/preferences';

type Inbox = Awaited<ReturnType<typeof getNotificationInbox>>;
export async function notificationRequest(path: string, data?: unknown) {
  const response = await fetch(`/api/notifications/${path}`, {
    credentials: 'same-origin',
    cache: 'no-store',
    signal: AbortSignal.timeout(15_000),
    ...(data === undefined
      ? {}
      : {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify(data),
        }),
  });
  const body: unknown = await response.json();
  if (!response.ok) throw new Error('notification_request');
  return body;
}
export function NotificationCenter({
  locale,
  initial,
  preferences,
  artist,
}: {
  locale: Locale;
  initial: Inbox;
  preferences: Awaited<ReturnType<typeof getNotificationPreferences>>;
  artist: boolean;
}) {
  const copy = notificationUiCopy(locale);
  const client = useQueryClient();
  const feed = useInfiniteQuery({
    queryKey: ['notification-inbox'],
    initialPageParam: null as number | null,
    initialData: { pages: [initial], pageParams: [null] },
    queryFn: async ({ pageParam }) =>
      (await notificationRequest(`inbox${pageParam ? `?cursor=${pageParam}` : ''}`)) as Inbox,
    getNextPageParam: (last) => last.nextCursor,
  });
  const read = useMutation({
    mutationFn: () => notificationRequest('read', {}),
    onSuccess: async () => {
      await Promise.all([
        client.invalidateQueries({ queryKey: ['notification-inbox'] }),
        client.invalidateQueries({ queryKey: ['notification-unread'] }),
      ]);
    },
  });
  const countText = (count: number) => copy.count.replace('{count}', String(count));
  return (
    <main className={styles.page} id="main-content">
      <NextLink href={`/${locale}/account`}>{copy.back}</NextLink>
      <h1>{copy.title}</h1>
      <section className={styles.section} aria-labelledby="notification-inbox-heading">
        <h2 id="notification-inbox-heading">{copy.inbox}</h2>
        <PillButton
          variant="outline"
          disabled={read.isPending || feed.data.pages[0]?.unread === 0}
          onClick={() => read.mutate()}
        >
          {read.isPending ? copy.pending : copy.read}
        </PillButton>
        {read.isError && <p role="alert">{copy.error}</p>}
        {feed.data.pages.every((page) => page.groups.length === 0) && <p>{copy.empty}</p>}
        <ul className={styles.list}>
          {feed.data.pages
            .flatMap((page) => page.groups)
            .map((group) => (
              <li className={styles.item} key={group.key}>
                <NextLink href={group.href}>
                  <strong>{group.subject}</strong>
                  <p>{group.body}</p>
                </NextLink>
                <p className={styles.meta}>
                  {countText(group.count)}
                  {group.unread > 0 && <span> · {copy.unread}</span>}
                </p>
              </li>
            ))}
        </ul>
        {feed.isError && <p role="alert">{copy.error}</p>}
        {feed.hasNextPage && (
          <PillButton
            variant="outline"
            disabled={feed.isFetchingNextPage}
            onClick={() => void feed.fetchNextPage()}
          >
            {feed.isFetchingNextPage ? copy.pending : copy.more}
          </PillButton>
        )}
      </section>
      <NotificationPreferences locale={locale} initial={preferences} />
      {artist && <NotificationComposer locale={locale} />}
    </main>
  );
}
