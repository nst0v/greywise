'use client';

import { useInfiniteQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { CheckCheck, ChevronRight } from 'lucide-react';

import { LocalDate } from '@/components/ui/local-date';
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
    <div className={styles.center}>
      <section className={styles.section} aria-labelledby="notification-inbox-heading">
        <div className={styles.heading}>
          <h2 id="notification-inbox-heading">{copy.inbox}</h2>
          <button
            type="button"
            disabled={read.isPending || feed.data.pages[0]?.unread === 0}
            onClick={() => read.mutate()}
          >
            <CheckCheck size={18} aria-hidden="true" />
            <span className="hover-underline">{read.isPending ? copy.pending : copy.read}</span>
          </button>
        </div>
        {read.isError && <p role="alert">{copy.error}</p>}
        {feed.data.pages.every((page) => page.groups.length === 0) && (
          <p className={styles.hint}>{copy.empty}</p>
        )}
        <ul className={styles.list}>
          {feed.data.pages
            .flatMap((page) => page.groups)
            .map((group) => (
              <li className={styles.item} key={group.key} data-unread={group.unread > 0}>
                <NextLink href={group.href}>
                  <strong lang={group.locale}>{group.subject}</strong>
                  <p lang={group.locale}>{group.body}</p>
                  <span className={styles.meta}>
                    <LocalDate value={group.createdAt} locale={locale} short />
                    {group.count > 1 && <span>{countText(group.count)}</span>}
                    {group.unread > 0 && <span className="sr-only">{copy.unread}</span>}
                  </span>
                  <ChevronRight size={18} aria-hidden="true" />
                </NextLink>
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
    </div>
  );
}
